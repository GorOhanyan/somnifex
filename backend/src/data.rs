//! Dream-book data: Armenian originals + Russian translations, loaded once from JSONL.
use regex::Regex;
use serde::Deserialize;
use std::{collections::HashMap, fs, path::Path, sync::LazyLock};

#[derive(Debug, Clone, Deserialize)]
pub struct Entry {
    pub slug: String,
    pub title: String,
    #[serde(default)]
    pub text: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Translation {
    pub slug: String,
    pub title: String,
    pub text: String,
}

/// One searchable dream entry: Russian if translated, else the original.
pub struct Doc {
    pub slug: String,
    pub hy_title: String,
    pub ru_title: Option<String>,
    title_lc: String,
    body_lc: String,
    pub body: String,
}

pub struct Store {
    pub docs: Vec<Doc>,
}

fn read_jsonl<T: for<'de> Deserialize<'de>>(path: &Path) -> Vec<T> {
    let Ok(raw) = fs::read_to_string(path) else { return vec![] };
    raw.lines().filter(|l| !l.trim().is_empty()).filter_map(|l| serde_json::from_str(l).ok()).collect()
}

static LINK: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\[([^\]]+)\]\([^)]*\)").unwrap());
static MARKS: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(?m)^\s*(#{1,6}|>|-)\s?|\*+").unwrap());
static SPACES: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\s+").unwrap());

/// Markdown → plain text (links keep their text, markers dropped).
pub fn plain(md: &str) -> String {
    let s = LINK.replace_all(md, "$1");
    let s = MARKS.replace_all(&s, "");
    let s: String = s.chars().filter(|c| !is_emoji(*c)).collect();
    SPACES.replace_all(&s, " ").trim().to_string()
}

fn is_emoji(c: char) -> bool {
    matches!(c as u32, 0x1F300..=0x1FAFF | 0x2600..=0x27BF | 0xFE0F | 0x200D)
}

impl Store {
    pub fn load(dir: &Path) -> Store {
        let entries: Vec<Entry> = read_jsonl(&dir.join("entries.jsonl"));
        let ru: HashMap<String, Translation> = read_jsonl::<Translation>(&dir.join("ru.jsonl"))
            .into_iter()
            .filter(|t| !t.title.is_empty() && !t.text.is_empty())
            .map(|t| (t.slug.clone(), t))
            .collect();
        let docs = entries
            .into_iter()
            .filter(|e| !e.text.is_empty())
            .map(|e| {
                let tr = ru.get(&e.slug);
                let body = plain(tr.map(|t| t.text.as_str()).unwrap_or(&e.text));
                let ru_title = tr.map(|t| t.title.clone());
                Doc {
                    title_lc: norm(ru_title.as_deref().unwrap_or(&e.title)),
                    body_lc: norm(&body),
                    slug: e.slug,
                    hy_title: e.title,
                    ru_title,
                    body,
                }
            })
            .collect();
        Store { docs }
    }

    pub fn translated(&self) -> usize {
        self.docs.iter().filter(|d| d.ru_title.is_some()).count()
    }

    /// Keyword retrieval over Russian titles and texts (crude stemming).
    pub fn retrieve(&self, query: &str, k: usize) -> Vec<&Doc> {
        let stems = stems(query);
        if stems.is_empty() {
            return vec![];
        }
        let mut scored: Vec<(u32, &Doc)> = self
            .docs
            .iter()
            .filter(|d| d.ru_title.is_some())
            .map(|d| {
                let mut s = 0;
                for w in &stems {
                    if d.title_lc.contains(w.as_str()) {
                        s += 5;
                    }
                    if d.body_lc.contains(w.as_str()) {
                        s += 1;
                    }
                }
                (s, d)
            })
            .filter(|(s, _)| *s >= 5)
            .collect();
        scored.sort_by(|a, b| b.0.cmp(&a.0));
        scored.into_iter().take(k).map(|(_, d)| d).collect()
    }
}

fn norm(s: &str) -> String {
    s.to_lowercase().replace('ё', "е")
}

const STOP: &[&str] = &[
    "мне", "что", "это", "как", "был", "была", "было", "были", "меня", "видел", "видела", "приснилось",
    "приснился", "приснилась", "снилось", "сне", "снится", "когда", "очень", "потом", "который", "которая",
    "этот", "этом", "есть", "ещё", "еще", "его", "нее", "них", "они", "она", "оно", "для", "при", "или",
    "так", "там", "тут", "все", "всё",
];

fn stems(q: &str) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for w in norm(q).split(|c: char| !c.is_alphabetic()) {
        let n = w.chars().count();
        if n < 3 || STOP.contains(&w) {
            continue;
        }
        let keep = if n > 5 { n - 2 } else if n > 3 { n - 1 } else { n };
        let stem: String = w.chars().take(keep).collect();
        if !out.contains(&stem) {
            out.push(stem);
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn plain_strips_markdown() {
        assert_eq!(plain("## Заголовок\n\n**Жирный** [зуб](erazahan-atam)\n- пункт"), "Заголовок Жирный зуб пункт");
    }
    #[test]
    fn stems_drop_stopwords() {
        assert_eq!(stems("Мне приснились выпавшие зубы"), vec!["приснили", "выпавш", "зуб"]);
    }
}
