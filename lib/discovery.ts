export interface Signals {
  sports: Set<string>;
  districts: Set<string>;
  following: Set<string>;
  sportActivity: Map<string, number>;
  authorActivity: Map<string, number>;
}

interface Candidate {
  authorId: string;
  sport: string;
  districtId?: string;
  createdAt: string;
}

export function signals(sports: string[], districts: string[], following: string[]) : Signals {
  return {
    sports: new Set(sports), districts: new Set(districts), following: new Set(following),
    sportActivity: new Map(), authorActivity: new Map(),
  };
}

export function learn(preferences: Signals, post: Pick<Candidate, "sport" | "authorId">, weight: number) {
  const { sportActivity, authorActivity } = preferences;
  sportActivity.set(post.sport, (sportActivity.get(post.sport) ?? 0) + weight);
  authorActivity.set(post.authorId, (authorActivity.get(post.authorId) ?? 0) + weight);
}

export function sportAffinity(preferences: Signals, sport: string) {
  return (preferences.sports.has(sport) ? 36 : 0) +
    Math.min(36, 12 * Math.log2(1 + (preferences.sportActivity.get(sport) ?? 0)));
}

// Bonuses are hours of recency. Even a strong affinity eventually gives way to fresh posts.
export function rank<T extends Candidate>(posts: T[], preferences: Signals): T[] {
  const score = (post: T) => (Date.parse(post.createdAt) || 0) / 3_600_000 +
    sportAffinity(preferences, post.sport) +
    (preferences.districts.has(post.districtId ?? "") ? 16 : 0) +
    (preferences.following.has(post.authorId) ? 28 : 0) +
    Math.min(24, 8 * Math.log2(1 + (preferences.authorActivity.get(post.authorId) ?? 0)));
  // Diversify near ties within the bounded ranking window, keeping a stable cursor.
  const pool = posts.map(post => ({ post, score: score(post) }));
  const result: T[] = [];
  while (pool.length) {
    const last = result.slice(-3);
    const adjusted = (item: typeof pool[number]) => item.score -
      18 * last.filter(p => p.authorId === item.post.authorId).length -
      (last.length === 3 && last.every(p => p.sport === item.post.sport) ? 10 : 0);
    const best = pool.reduce((i, item, j) => adjusted(item) > adjusted(pool[i]) ? j : i, 0);
    result.push(pool.splice(best, 1)[0].post);
  }
  return result;
}

export const RANK_WINDOW = 72;
export interface Position { date: string; id: string }
export interface RankedCursor { older: Position | null; pending: string[] }
const objectId = /^[0-9a-f]{24}$/;

export function position(date: string, id: string): Position | null {
  return objectId.test(id) && date.length <= 32 && Number.isFinite(Date.parse(date)) ? { date, id } : null;
}

// Carry the remaining order, never preferences or post bodies. New likes, hides and
// inserts cannot shift earlier pages. The IDs are untrusted and must be re-authorized.
export function encodeRanked({ older, pending }: RankedCursor): string | null {
  if (!older && !pending.length) return null;
  return `r1|${older?.date ?? ""}|${older?.id ?? ""}|${pending.join(".")}`;
}

export function decodeRanked(value: string): RankedCursor | null {
  if (value.length > 2600) return null;
  const [version, date, id, ids, extra] = value.split("|");
  if (version !== "r1" || ids === undefined || extra !== undefined) return null;
  const older = position(date, id);
  if (!older && (date || id || !ids)) return null;
  const pending = ids ? ids.split(".") : [];
  if (pending.length > 100 || new Set(pending).size !== pending.length || pending.some(s => !objectId.test(s))) return null;
  return { older, pending };
}

export const escapeSearch = (query: string) => query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const tagCharacter = "[\\p{L}\\p{M}\\p{N}_]";

// The same pattern runs in MongoDB PCRE2 and in JS; include Tamil combining marks.
export function tagPattern(tag: string) {
  return `(?:^|[^\\p{L}\\p{M}\\p{N}_])#(${tag ? escapeSearch(tag) : `${tagCharacter}{1,63}`})(?!${tagCharacter})`;
}

export interface Trend { tag?: string; sport?: string; count: number }
export interface TrendSource {
  districtId?: string;
  authorId?: string;
  createdAt?: string;
  title?: { en?: string; ta?: string };
  content?: { en?: string; ta?: string };
  sport?: string;
}

export function trending(posts: TrendSource[], model?: Signals): Trend[] {
  const scores = new Map<Trend, number>();
  const tags = new Map<string, Trend>();
  const sports = new Map<string, Trend>();
  const pattern = new RegExp(tagPattern(""), "gu");
  for (const post of posts) {
    const weight = 1 + (model ? sportAffinity(model, post.sport ?? "") / 40 : 0) +
      (model?.districts.has(post.districtId ?? "") ? .6 : 0) +
      (model?.following.has(post.authorId ?? "") ? .5 : 0) +
      (Date.parse(post.createdAt ?? "") > Date.now() - 86400000 ? .7 : 0);
    const add = (trend: Trend) => {
      trend.count++;
      scores.set(trend, (scores.get(trend) ?? 0) + weight);
    };
    const body = [post.title?.en, post.title?.ta, post.content?.en, post.content?.ta].join(" ");
    const seen = new Set<string>();
    for (const match of body.matchAll(pattern)) {
      const key = match[1].toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const trend = tags.get(key) ?? { tag: match[1], count: 0 };
      add(trend);
      tags.set(key, trend);
    }
    if (post.sport && post.sport !== "other") {
      const trend = sports.get(post.sport) ?? { sport: post.sport, count: 0 };
      add(trend);
      sports.set(post.sport, trend);
    }
  }
  const top = (values: Map<string, Trend>) => [...values.values()].sort((a, b) => scores.get(b)! - scores.get(a)!);
  return [...top(tags).slice(0, 6), ...top(sports).slice(0, 3)];
}
