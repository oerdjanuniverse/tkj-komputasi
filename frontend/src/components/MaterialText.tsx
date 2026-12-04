import type { ReactNode } from "react";

// Renders material text with light formatting: "## " headings, "### " subheadings,
// "> " activity notes, "| a | b |" tables, indented list items (1. / a. / 1) / a) / -),
// "_caption_" lines and **bold**. Plain text still renders as paragraphs.

type Block =
  | { kind: "h2" | "h3" | "note" | "caption" | "p"; text: string }
  | { kind: "li"; marker: string; level: number; text: string }
  | { kind: "table"; rows: string[][] };

const LIST_RE = /^(\s*)([-•]|\d+[.)]|[a-z][.)])\s+(.*)$/;

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4
      ? <strong key={`${i}-${part}`} className="font-bold text-slate-900">{part.slice(2, -2)}</strong>
      : <span key={`${i}-${part}`}>{part}</span>,
  );
}

function parse(text: string): Block[] {
  const blocks: Block[] = [];
  for (const raw of text.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("|")) {
      const cells = trimmed.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const last = blocks[blocks.length - 1];
      if (last?.kind === "table") last.rows.push(cells);
      else blocks.push({ kind: "table", rows: [cells] });
      continue;
    }
    if (trimmed.startsWith("### ")) { blocks.push({ kind: "h3", text: trimmed.slice(4) }); continue; }
    if (trimmed.startsWith("## ")) { blocks.push({ kind: "h2", text: trimmed.slice(3) }); continue; }
    if (trimmed.startsWith("> ")) { blocks.push({ kind: "note", text: trimmed.slice(2) }); continue; }
    if (/^_.+_$/.test(trimmed)) { blocks.push({ kind: "caption", text: trimmed.slice(1, -1) }); continue; }
    const m = LIST_RE.exec(line);
    if (m) {
      blocks.push({ kind: "li", level: Math.floor(m[1].length / 3), marker: m[2] === "-" ? "•" : m[2], text: m[3] });
      continue;
    }
    // Indented text without a marker continues the previous list item.
    const prev = blocks[blocks.length - 1];
    if (/^\s+/.test(line) && prev?.kind === "li") { prev.text += ` ${trimmed}`; continue; }
    blocks.push({ kind: "p", text: trimmed });
  }
  return blocks;
}

function renderBlock(b: Block, i: number) {
  switch (b.kind) {
    case "h2":
      return <h3 key={i} className="mt-7 border-b border-slate-200 pb-2 text-lg font-extrabold text-slate-900 first:mt-0">{inline(b.text)}</h3>;
    case "h3":
      return <h4 key={i} className="mt-5 text-base font-bold text-slate-900">{inline(b.text)}</h4>;
    case "note":
      return <p key={i} className="mt-3 inline-block rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-800">{inline(b.text)}</p>;
    case "caption":
      return <p key={i} className="mt-2 text-center text-sm italic text-slate-500">{inline(b.text)}</p>;
    case "li":
      return (
        <div key={i} className="mt-1.5 flex gap-2" style={{ paddingLeft: `${b.level * 1.5}rem` }}>
          <span className="min-w-[1.5rem] shrink-0 font-semibold text-slate-500">{b.marker}</span>
          <span className="flex-1">{inline(b.text)}</span>
        </div>
      );
    case "table":
      return (
        <div key={i} className="my-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="bg-slate-100 text-slate-800">
              <tr>{b.rows[0].map((c, ci) => <th key={`h-${ci}-${c}`} className="px-3 py-2 font-bold">{inline(c)}</th>)}</tr>
            </thead>
            <tbody>
              {b.rows.slice(1).map((row, ri) => (
                <tr key={`r-${ri}-${row[0]}`} className="border-t border-slate-200 align-top">
                  {row.map((c, ci) => <td key={`c-${ci}-${c}`} className="px-3 py-2">{inline(c)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return <p key={i} className="mt-3 first:mt-0">{inline(b.text)}</p>;
  }
}

export function MaterialText({ text }: { text: string }) {
  return <>{parse(text).map(renderBlock)}</>;
}
