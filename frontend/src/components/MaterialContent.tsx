// Renders material text. A line of the form [gambar:<id>|keterangan] becomes an image with caption;
// everything else is shown as plain paragraphs (line breaks preserved).
export const IMAGE_LINE = /^\[gambar:([a-f0-9]{32})(?:\|(.*))?\]$/;

export const imageMarker = (id: string, caption: string) => `[gambar:${id}${caption.trim() ? `|${caption.trim().replace(/[\]\n]/g, " ")}` : ""}]`;

type Block = { kind: "text"; text: string } | { kind: "image"; id: string; caption: string };

function toBlocks(content: string): Block[] {
  const blocks: Block[] = [];
  let buffer: string[] = [];
  const flush = () => {
    const text = buffer.join("\n").trim();
    if (text) blocks.push({ kind: "text", text });
    buffer = [];
  };
  for (const line of content.split("\n")) {
    const match = line.trim().match(IMAGE_LINE);
    if (match) {
      flush();
      blocks.push({ kind: "image", id: match[1], caption: match[2]?.trim() ?? "" });
    } else buffer.push(line);
  }
  flush();
  return blocks;
}

export default function MaterialContent({ content, testId = "material-content" }: { content: string; testId?: string }) {
  const blocks = toBlocks(content);
  if (!blocks.length) return <p data-testid={`${testId}-empty`} className="text-slate-500">Isi materi belum ditulis guru.</p>;
  return (
    <div data-testid={testId} className="space-y-4">
      {blocks.map((b, i) =>
        b.kind === "text" ? (
          <p key={i} className="whitespace-pre-wrap">{b.text}</p>
        ) : (
          <figure data-testid={`${testId}-image-${b.id}`} key={i} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <img src={`/api/learning/images/${b.id}`} alt={b.caption || "Gambar materi"} loading="lazy" className="mx-auto max-h-[480px] w-auto max-w-full object-contain" />
            {b.caption && <figcaption className="border-t border-slate-200 px-4 py-2 text-center text-[13px] text-slate-600">{b.caption}</figcaption>}
          </figure>
        ),
      )}
    </div>
  );
}
