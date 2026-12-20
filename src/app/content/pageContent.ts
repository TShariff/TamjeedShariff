import { useEffect, useState } from "react";
import { pages } from "../pages/pages";

const cache = new Map<string, string>();
const inflight = new Map<string, Promise<string>>();

export function pageUrl(name: string) {
  return `${process.env.PUBLIC_URL}/pages/${name}`;
}

export function loadPage(name: string): Promise<string> {
  if (pages.find((p) => p.name === name)?.app) return Promise.resolve("");
  const hit = cache.get(name);
  if (hit !== undefined) return Promise.resolve(hit);
  const pending = inflight.get(name);
  if (pending) return pending;
  const p = fetch(pageUrl(name))
    .then((r) => r.text())
    .then((t) => {
      cache.set(name, t);
      inflight.delete(name);
      return t;
    })
    .catch(() => {
      inflight.delete(name);
      return "";
    });
  inflight.set(name, p);
  return p;
}

export function loadAllPages(): Promise<Record<string, string>> {
  return Promise.all(pages.map((p) => loadPage(p.name))).then((texts) => {
    const out: Record<string, string> = {};
    pages.forEach((p, i) => (out[p.name] = texts[i]));
    return out;
  });
}

export function useMarkdown(name: string | undefined): string | null {
  const [text, setText] = useState<string | null>(
    name ? cache.get(name) ?? null : null
  );
  useEffect(() => {
    if (!name) {
      setText(null);
      return;
    }
    let live = true;
    setText(cache.get(name) ?? null);
    loadPage(name).then((t) => live && setText(t));
    return () => {
      live = false;
    };
  }, [name]);
  return text;
}

export interface OutlineItem {
  line: number; // 1-based
  level: number;
  text: string;
}

function stripInline(s: string) {
  return s
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/🔗/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function slugify(s: string) {
  return stripInline(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function parseOutline(md: string): OutlineItem[] {
  const items: OutlineItem[] = [];
  md.split("\n").forEach((raw, i) => {
    const h = raw.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      items.push({ line: i + 1, level: h[1].length, text: stripInline(h[2]) });
      return;
    }
    // "**Role** @ [Company](...)" lines act as sections in experience.md
    const b = raw.match(/^\*\*(.+?)\*\*\s*@\s*(.*)$/);
    if (b) {
      items.push({
        line: i + 1,
        level: 2,
        text: stripInline(`${b[1]} @ ${b[2]}`).replace(/\(.*$/, "").trim(),
      });
    }
  });
  return items;
}
