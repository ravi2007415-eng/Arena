// A single untimed caption or one mm:ss cue per line. Render text only.
export function parseCaptions(value: string) {
  if (!value.trim()) return [];
  if (value.length > 4000) return null;
  const lines = value.trim().split(/\r?\n/);
  const cues: { start: number; text: string }[] = [];
  for (const line of lines) {
    const match = /^(\d{1,3}):([0-5]\d)\s+(.+)$/.exec(line.trim());
    if (!match && (lines.length > 1 || /^\d+:/.test(line))) return null;
    const start = match ? Number(match[1]) * 60 + Number(match[2]) : 0;
    const text = (match?.[3] ?? line).trim();
    if (!text || text.length > 180 || start <= (cues.at(-1)?.start ?? -1)) return null;
    cues.push({ start, text });
  }
  return cues;
}
