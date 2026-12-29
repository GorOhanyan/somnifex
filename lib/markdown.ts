/** Minimal Markdown → HTML for our own dream texts: ##/###/####, paragraphs, - lists, > quotes, **b**, *i*, [text](slug), ---. */

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type LinkFn = (slug: string) => string | null;

const EMOJI = /(?:\p{Extended_Pictographic}[\uFE0F\u200D\u20E3]*)+\s*/gu;

function inline(s: string, link: LinkFn): string {
  let out = esc(s.replace(EMOJI, "").replace(/ {2,}/g, " ").trim());
  out = out.replace(/\[([^\]]+)\]\(([a-z0-9-]+)\)/g, (_m, text: string, slug: string) => {
    const href = link(slug);
    return href ? `<a href="${href}">${text}</a>` : text;
  });
  out = out.replace(/\*\*([^*]+?)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, "$1<em>$2</em>");
  return out.replace(/\*\*/g, "");
}

/** Model answers often skip blank lines: split headings, rules and lists into their own blocks. */
function separateBlocks(md: string): string {
  const kind = (l: string) => (/^#{2,4} /.test(l) || l === "---" ? "head" : /^- /.test(l) ? "ul" : /^\d+\. /.test(l) ? "ol" : l === "" ? "" : "text");
  const out: string[] = [];
  for (const raw of md.replace(/\r/g, "").split("\n")) {
    let line = raw.replace(/^\* /, "- ").replace(/^# /, "### ").replace(/^(\d+)\) /, "$1. ");
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) line = "---";
    const prev = out[out.length - 1];
    const k = kind(line);
    if (prev !== undefined && prev !== "" && k !== "" && (k === "head" || kind(prev) === "head" || k !== kind(prev))) out.push("");
    out.push(line);
  }
  return out.join("\n");
}

export function mdToHtml(md: string, link: LinkFn): string {
  const blocks = separateBlocks(md).split(/\n{2,}/);
  const html: string[] = [];
  for (const raw of blocks) {
    const b = raw.trim();
    if (!b) continue;
    const h = b.match(/^(#{2,4}) ([\s\S]+)$/);
    if (h) {
      const lvl = h[1].length;
      html.push(`<h${lvl}>${inline(h[2].replace(/\n/g, " "), link)}</h${lvl}>`);
      continue;
    }
    if (b === "---") {
      html.push("<hr>");
      continue;
    }
    const lines = b.split("\n");
    if (lines.every((l) => l.startsWith(">"))) {
      const inner = lines.map((l) => l.replace(/^>\s?/, "")).join("\n");
      html.push(`<blockquote>${mdToHtml(inner, link)}</blockquote>`);
      continue;
    }
    if (lines.every((l) => /^(- |\d+\. )/.test(l))) {
      const ordered = /^\d+\. /.test(lines[0]);
      const items = lines.map((l) => `<li>${inline(l.replace(/^(- |\d+\. )/, ""), link)}</li>`).join("");
      html.push(ordered ? `<ol>${items}</ol>` : `<ul>${items}</ul>`);
      continue;
    }
    html.push(`<p>${lines.map((l) => inline(l, link)).join("<br>")}</p>`);
  }
  return html.join("\n");
}

export function mdToPlain(md: string): string {
  return md
    .replace(EMOJI, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*]+/g, "")
    .replace(/^- /gm, "")
    .replace(/\s+/g, " ")
    .trim();
}
