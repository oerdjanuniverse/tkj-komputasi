/**
 * Reads the backend's SSE stream. `data: {"content": ...}` chunks go to onText;
 * an `event: error` frame (`data: {"error": ...}`) is thrown as an Error with that message.
 */
export async function readSse(res: Response, onText: (text: string) => void): Promise<void> {
  const reader = res.body?.getReader();
  if (!reader) throw new Error("stream unavailable");
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split("\n\n");
    buffer = frames.pop() ?? "";
    for (const frame of frames) handleFrame(frame, onText);
  }
}

function handleFrame(frame: string, onText: (text: string) => void) {
  const lines = frame.split("\n");
  const event = lines.find((l) => l.startsWith("event: "))?.slice(7).trim();
  const data = lines.find((l) => l.startsWith("data: "));
  if (!data) return;
  const payload = JSON.parse(data.slice(6)) as { content?: string; error?: string };
  if (event === "error") throw new Error(payload.error ?? "Terjadi kendala. Coba lagi.");
  if (payload.content) onText(payload.content);
}
