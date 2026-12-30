export interface Score {
  home: string;
  away: string;
  a: number;
  b: number;
  mvp?: string;
}

export interface Fixture {
  id: string;
  home?: string;
  away?: string;
  bye?: boolean;
  result?: Score;
}

export type Bracket = Fixture[][];
export interface LiveScore extends Score { fixtureId?: string; updatedAt: string }

export function validScore(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 100000;
}

// Seed in acceptance order. Spread first-round byes so every later slot has a source.
export function knockout(names: string[]): Bracket | null {
  if (names.length < 2 || names.length > 32 || new Set(names.map(n => n.toLowerCase())).size !== names.length) return null;
  const width = 2 ** Math.ceil(Math.log2(names.length));
  const rounds: Bracket = [];
  for (let count = width / 2; count >= 1; count /= 2) {
    rounds.push(Array.from({ length: count }, (_, i) => ({ id: `${rounds.length + 1}-${i + 1}` })));
  }
  for (const [i, game] of rounds[0].entries()) {
    game.home = names[i];
    const away = names[width - i - 1];
    if (away) game.away = away;
    else {
      game.bye = true;
      rounds[1][Math.floor(i / 2)][i % 2 ? "away" : "home"] = game.home;
    }
  }
  return rounds;
}

export function advance(rounds: Bracket, id: string, a: number, b: number, mvp?: string) {
  if (!validScore(a) || !validScore(b) || a === b) return null;
  const bracket = structuredClone(rounds);
  const r = bracket.findIndex(round => round.some(f => f.id === id));
  if (r < 0) return null;
  const i = bracket[r].findIndex(f => f.id === id);
  const game = bracket[r][i];
  if (game.result || !game.home || !game.away) return null;
  game.result = { home: game.home, away: game.away, a, b, ...(mvp && { mvp }) };
  const next = bracket[r + 1]?.[Math.floor(i / 2)];
  if (next) next[i % 2 ? "away" : "home"] = a > b ? game.home : game.away;
  return { bracket, final: !next, result: game.result };
}

export function standings(results: Score[]) {
  const rows = new Map<string, { name: string; wins: number; draws: number; losses: number; difference: number; points: number }>();
  function record(name: string, margin: number) {
    const key = name.trim().toLowerCase();
    const row = rows.get(key) ?? { name, wins: 0, draws: 0, losses: 0, difference: 0, points: 0 };
    if (margin > 0) row.wins++;
    else if (!margin) row.draws++;
    else row.losses++;
    row.difference += margin;
    row.points = row.wins * 3 + row.draws;
    rows.set(key, row);
  }
  for (const { home, away, a, b } of results) {
    record(home, a - b);
    record(away, b - a);
  }
  return [...rows.values()].sort((a, b) =>
    b.points - a.points || b.difference - a.difference || b.wins - a.wins || a.name.localeCompare(b.name));
}

export function indiaDate(ms: number) {
  return new Date(ms + 330 * 60000).toISOString().slice(0, 10);
}

export function matchStart(date?: string, time?: string) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || (time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))) return NaN;
  const ms = Date.parse(`${date}T${time || "09:00"}:00+05:30`);
  return Number.isFinite(ms) && indiaDate(ms) === date ? ms : NaN;
}

export function monthCells(month: string) {
  const first = new Date(`${month}-01T00:00:00Z`);
  const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return Array.from({ length: first.getUTCDay() + count }, (_, i) => i < first.getUTCDay() ?
    "" : `${month}-${String(i + 1 - first.getUTCDay()).padStart(2, "0")}`);
}

interface CalendarEvent { id: string; title: string; location: string; date?: string; time?: string }

function escapeText(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\r\n?|\n/g, "\\n").replace(/[,;]/g, "\\$&");
}

// RFC 5545 lines are limited to 75 octets; never split a Tamil code point.
function foldLine(line: string) {
  let size = 0, folded = "";
  for (const c of line) {
    const n = c.codePointAt(0)!;
    const bytes = n <= 0x7f ? 1 : n <= 0x7ff ? 2 : n <= 0xffff ? 3 : 4;
    if (size + bytes > 75) { folded += "\r\n "; size = 1; }
    folded += c;
    size += bytes;
  }
  return folded;
}

export function calendarFile(events: CalendarEvent[], now: number) {
  const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Arena//Match Calendar//EN", "CALSCALE:GREGORIAN"];
  for (const e of events) {
    const start = matchStart(e.date, e.time);
    if (!Number.isFinite(start)) continue;
    lines.push("BEGIN:VEVENT", `UID:${encodeURIComponent(e.id)}@arena`, `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(start)}`, "DURATION:PT1H", `SUMMARY:${escapeText(e.title)}`,
      `LOCATION:${escapeText(e.location)}`, "END:VEVENT");
  }
  return [...lines, "END:VCALENDAR", ""].map(foldLine).join("\r\n");
}
