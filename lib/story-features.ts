import type { Story } from "./arena-types";

export const colors = ["blue", "rose", "mint", "gold", "white"] as const;
export const fonts = ["bold", "classic", "mono"] as const;
export const positions = ["top", "center", "bottom"] as const;
export const stickers = ["🔥", "🏆", "💪", "⚡", "❤️", "👏", "🏏", "⚽", "🎯", "🥇", "🏀", "🏸", "🏐", "🏁", "🏋️", "👟"];

export interface StoryStyle {
  color: typeof colors[number];
  font: typeof fonts[number];
  position: typeof positions[number];
  stickers: string[];
  countdown?: string;
}
export interface StoryPoll {
  question: string;
  options: string[];
  counts: number[];
  myVote: number | null;
  quiz?: boolean;
  answer?: number;
}
export interface ExtendedStory extends Story {
  style?: StoryStyle;
  poll?: StoryPoll;
  question?: string;
  canInteract?: boolean;
}

type Extras = {
  style?: StoryStyle;
  poll?: Pick<StoryPoll, "question" | "options" | "answer" | "quiz">;
  question?: string;
};

const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
function pick<T extends string>(choices: readonly T[], value: unknown, fallback: T) {
  return value === undefined ? fallback : choices.find(c => c === value);
}

// Explicit allowlist: clients cannot seed vote totals, supply CSS or override authorship.
export function storyExtras(body: Record<string, unknown>, spam: (s: string) => boolean): Extras | null {
  const extras: Extras = {};
  const { style, poll, question } = body;
  if (style !== undefined) {
    if (!object(style)) return null;
    const color = pick(colors, style.color, "blue");
    const font = pick(fonts, style.font, "bold");
    const position = pick(positions, style.position, "center");
    const icons = style.stickers === undefined ? [] : style.stickers;
    if (!color || !font || !position || !Array.isArray(icons) || icons.length > 3 ||
        !icons.every(icon => stickers.includes(icon))) return null;
    extras.style = { color, font, position, stickers: icons };
    if (style.countdown !== undefined) {
      if (typeof style.countdown !== "string" || !Number.isFinite(Date.parse(style.countdown))) return null;
      extras.style.countdown = new Date(style.countdown).toISOString();
    }
  }
  const label = (value: unknown, max: number) => {
    if (typeof value !== "string") return "";
    const s = value.trim();
    return s.length <= max && !spam(s) ? s : "";
  };
  if (question !== undefined) {
    extras.question = label(question, 120);
    if (!extras.question || poll !== undefined) return null;
  }
  if (poll !== undefined) {
    if (!object(poll) || !Array.isArray(poll.options) || poll.options.length < 2 || poll.options.length > 4) return null;
    const prompt = label(poll.question, 120);
    const options = poll.options.map(v => label(v, 40));
    if (!prompt || options.includes("") ||
        new Set(options.map(o => o.normalize().toLowerCase())).size !== options.length) return null;
    extras.poll = { question: prompt, options };
    if (poll.answer !== undefined) {
      if (typeof poll.answer !== "number" || !Number.isInteger(poll.answer) || poll.answer < 0 || poll.answer >= options.length) return null;
      extras.poll.answer = poll.answer;
      extras.poll.quiz = true;
    }
  }
  return extras;
}

export function pollResults(poll: NonNullable<Extras["poll"]>,
  rows: { choice: number; count: number; mine: number }[]): StoryPoll {
  const counts = poll.options.map(() => 0);
  let myVote: number | null = null;
  for (const row of rows) {
    if (!Number.isInteger(row.choice) || row.choice < 0 || row.choice >= counts.length) continue;
    counts[row.choice] = row.count;
    if (row.mine) myVote = row.choice;
  }
  return { question: poll.question, options: poll.options, counts, myVote, quiz: poll.quiz, answer: poll.answer };
}

export function storyMessage(story: ExtendedStory, text: string, ta: boolean, reaction = false) {
  const prompt = story.question || story.poll?.question || story.text;
  const context = prompt ? `“${Array.from(prompt).slice(0, 80).join("")}”` :
    new Date(story.createdAt).toLocaleString(ta ? "ta-IN" : "en-IN");
  const label = reaction ? (ta ? "ஸ்டோரி எதிர்வினை" : "Story reaction") :
    story.question ? (ta ? "கேள்விக்கான பதில்" : "Story answer") : (ta ? "ஸ்டோரி பதில்" : "Story reply");
  return `${label} · ${context}\n${text.trim()}`;
}
