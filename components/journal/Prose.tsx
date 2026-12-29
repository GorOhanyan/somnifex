// Article typography for Markdown rendered by lib/markdown (local to journal pages).
export default function Prose({ html, className = "" }: { html: string; className?: string }) {
  return (
    <>
      <style>{`
.prose-min{font-size:18px;line-height:1.65;color:var(--text);max-width:64ch}
.prose-min>*+*{margin-top:18px}
.prose-min>:first-child{margin-top:0}
.prose-min h2,.prose-min h3,.prose-min h4{font-family:var(--font-serif),system-ui,sans-serif;font-weight:500;letter-spacing:-0.01em}
.prose-min h2{font-size:clamp(24px,2.6vw,32px);line-height:1.18;margin-top:56px;padding-top:24px;border-top:2px solid var(--text)}
.prose-min h3{font-size:clamp(20px,2vw,24px);line-height:1.25;margin-top:40px}
.prose-min h4{font-size:18px;font-weight:600;margin-top:28px;font-family:inherit}
.prose-min strong{font-weight:600}
.prose-min em{font-style:normal;font-weight:500}
.prose-min a{color:var(--candle);font-weight:500;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:4px}
.prose-min a:hover{text-decoration-thickness:3px}
.prose-min ul,.prose-min ol{padding-left:0;list-style:none;counter-reset:n}
.prose-min li{position:relative;padding-left:32px}
.prose-min li+li{margin-top:10px}
.prose-min ul li::before{content:"";position:absolute;left:4px;top:.6em;width:12px;height:12px;border-radius:50%;background:var(--ochre)}
.prose-min ol li{counter-increment:n}
.prose-min ol li::before{content:counter(n);position:absolute;left:0;top:.15em;width:24px;height:24px;border-radius:50%;background:var(--text);color:var(--bg);font-size:13px;font-weight:600;display:grid;place-items:center;line-height:1}
.prose-min hr{border:0;border-top:2px solid var(--text);margin:40px 0}
.prose-min blockquote{background:var(--raised);border-radius:0 0 0 0;border-left:12px solid var(--ochre);padding:20px 24px;font-size:19px;line-height:1.55}
.prose-min blockquote p+p{margin-top:12px;font-size:15px;color:var(--text-2)}
.prose-min table{border-collapse:collapse;width:100%}
.prose-min td,.prose-min th{border-bottom:1px solid var(--line);padding:8px 12px;text-align:left}
`}</style>
      <div className={`prose-min ${className}`} dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}
