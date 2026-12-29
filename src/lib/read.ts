import type { ApiClient } from "./http";

export interface Article {
  id: number;
  sourceId: string;
  source: string;
  url: string;
  title: string;
  author?: string;
  summary: string;
  content?: string;
  published: string;
  read: boolean;
  state: string;
  minutes?: number;
  labels: string[];
  later?: string;
  kept?: number;
  why?: string;
  duration?: number;
  position?: number;
  enclosureUrl?: string;
  enclosureType?: string;
}

export interface Today {
  picks: Article[];
  upcoming: Article[];
  waiting?: Article[];
  note?: string;
  fresh: { articles: number; sources: number };
}

export interface Mark {
  id: number;
  keptId: number;
  quote: string;
  note?: string;
  title: string;
}

export interface Kept {
  id: number;
  itemId?: number;
  title: string;
  source: string;
  author?: string;
  url: string;
  category: string;
  keptAt: string;
  note?: string;
  content?: string;
  marks: Mark[];
  markCount: number;
}

export interface Source {
  id: string;
  name: string;
  url: string;
  siteUrl: string;
  folder: string;
  unread: number;
  error?: string;
  weight?: number;
  podcast?: boolean;
  articles30: number;
  opened30: number;
  lastFetch?: string;
}

export interface SourcePreview {
  title: string;
  url: string;
  siteUrl: string;
  description?: string;
  folder?: string;
  following: boolean;
  perDay: number;
  articles: { title: string; url: string; published: string }[];
  lists?: { list: string; count: number; articles: { title: string }[] }[];
}

export interface Rule {
  id: string;
  paused: boolean;
  hits: number;
  when: { field: string; not?: boolean; values: string[] }[];
  then: { do: string; label?: string }[];
}
export interface Mute {
  id: string;
  words: string;
  until?: string;
  hidden: number;
}
export interface Watcher {
  id: string;
  name: string;
  words: string;
  new: number;
  notify: boolean;
}
export interface Label {
  label: string;
  unread: number;
  temporary?: boolean;
}

export interface Stats {
  from: string;
  to: string;
  totals: { arrived: number; opened: number; kept: number; minutes: number };
  before?: { arrived: number; opened: number; kept: number; minutes: number };
  days: { date: string; arrived: number; opened: number; kept: number; minutes: number }[];
  insights: { text: string }[];
  five: { days: number; chosen: number; opened: number; more: number; less: number };
  memory: { all: number; fresh: number; highlights: number; notes: number };
  sources: { all: number; broken: number; top: { name: string; arrived: number; opened: number; minutes: number }[] };
}

export type BulkChange =
  | { do: "read" | "new" | "skip" }
  | { do: "later"; until?: string }
  | { do: "keep"; category?: string }
  | { do: "label" | "unlabel"; label: string };

export type Shelf =
  | "unread"
  | "all"
  | "later"
  | "toread"
  | "recent"
  | "read"
  | "new"
  | "listening"
  | "episodes"
  | "edition"
  | "explore"
  | "halfway";

export interface ArticlePage {
  items: Article[];
  next?: string;
}

const seg = encodeURIComponent;
const V = "/api/v1";
/** The languages Read itself writes answers and reasons in. */
const ownLanguage = (lang: string) => (["en", "it", "uk", "ru"].includes(lang) ? lang : "en");

export class ReadApi {
  constructor(
    readonly http: ApiClient,
    private readonly lang = "en",
  ) {}

  articleUrl = (id: number) => `${this.http.baseUrl}/?item=${id}`;
  keptUrl = (id: number) => `${this.http.baseUrl}/memory?kept=${id}`;

  // Your five
  today = () => this.http.json<Today>(`${V}/today`, { query: { lang: ownLanguage(this.lang) } });
  chooseAgain = () =>
    this.http.json<Today>(`${V}/today/again`, {
      method: "POST",
      query: { lang: ownLanguage(this.lang) },
      timeoutMs: 120_000,
    });
  feedback = (id: number, more: boolean) =>
    this.http.json<Today>(`${V}/today/feedback/${id}`, { method: "POST", body: { more } });

  // Articles
  /** `place` is a shelf (`show:later`) or a place (`folder:…`, `source:…`, `label:…`, `watcher:…`). */
  async articles(place: string, q = "", before?: string, limit = 50): Promise<ArticlePage> {
    const cut = place.indexOf(":");
    const kind = place.slice(0, cut);
    const value = place.slice(cut + 1);
    if (kind === "show" && !q) {
      if (value === "edition") {
        const { stories } = await this.http.json<{ stories: { lead: Article; also: Article[] }[] }>(`${V}/edition`);
        return { items: stories.map((story) => story.lead) };
      }
      if (value === "explore") {
        const { unusual, shelves } = await this.http.json<{ unusual?: Article; shelves: { items: Article[] }[] }>(
          `${V}/explore`,
        );
        const items = [...(unusual ? [unusual] : []), ...shelves.flatMap((shelf) => shelf.items)];
        return { items: [...new Map(items.map((item) => [item.id, item])).values()] };
      }
      if (value === "halfway") return this.http.json<ArticlePage>(`${V}/halfway`);
    }
    const special = ["edition", "explore", "halfway"].includes(value);
    // Words search everything of a place, also what is read.
    const show = kind === "show" ? (special ? "all" : value) : q ? "all" : "unread";
    return this.http.json<ArticlePage>(`${V}/items`, {
      query: { show, q, before, limit, ...(kind === "show" ? {} : { [kind]: value }) },
    });
  }
  article = async (id: number) => (await this.http.json<{ item: Article }>(`${V}/items/${id}`)).item;
  /** Reads the whole text from the article's own page. */
  fullPage = async (id: number) =>
    (await this.http.json<{ item: Article }>(`${V}/items/${id}/page`, { method: "POST", timeoutMs: 60_000 })).item;
  similar = async (id: number) => (await this.http.json<{ items: Article[] }>(`${V}/items/${id}/similar`)).items;
  setArticle = (id: number, change: { read?: boolean; state?: string; later?: string }) =>
    this.http.json<void>(`${V}/items/${id}`, { method: "PATCH", body: change });
  bulk = (ids: number[], change: BulkChange) =>
    this.http.json<{ changed: number; undo: string }>(`${V}/items/bulk`, { method: "POST", body: { ids, ...change } });
  undoBulk = (undo: string) => this.http.json<void>(`${V}/items/bulk/undo`, { method: "POST", body: { undo } });
  savePage = async (url: string) =>
    (await this.http.json<{ item: Article }>(`${V}/saved`, { method: "POST", body: { url }, timeoutMs: 60_000 })).item;
  labels = async () => (await this.http.json<{ labels: Label[] }>(`${V}/labels`)).labels;
  sendToOpenTodo = (id: number) =>
    this.http.json<{ sent: boolean }>(`${V}/items/${id}/opentodo`, { method: "POST", timeoutMs: 30_000 });

  // AI
  summary = async (id: number) =>
    (
      await this.http.whenReady<{ summary: string }>(`${V}/items/${id}/summary`, {
        method: "POST",
        body: { language: this.lang },
      })
    ).summary;
  /** The server translates some paragraphs at a time: the same request goes on until all are done. */
  async translate(id: number, onProgress?: (done: number, total: number) => void) {
    let last = -1;
    for (;;) {
      const { translation } = await this.http.whenReady<{
        translation: { title: string; content: string; translated: number; total: number };
      }>(`${V}/items/${id}/translation`, { method: "POST", body: { lang: this.lang } });
      onProgress?.(translation.translated, translation.total);
      if (translation.translated >= translation.total || translation.translated === last) return translation;
      last = translation.translated;
    }
  }
  ask = (question: string) =>
    this.http.whenReady<{ answer: string; sources: { id: number; n: number; title: string; source: string }[] }>(
      `${V}/ask`,
      { method: "POST", body: { question, lang: ownLanguage(this.lang) } },
    );
  askMemory = (subject: string) =>
    this.http.whenReady<{
      answer?: string;
      cited?: { id: number; n: number; title: string; source: string }[];
      kept: Kept[];
      quotes: Mark[];
    }>(`${V}/memory/ask`, { method: "POST", body: { subject, answer: true, lang: ownLanguage(this.lang) } });

  // Memory
  memory = async (q: string, category: string) =>
    (await this.http.json<{ kept: Kept[] }>(`${V}/memory`, { query: { q, category } })).kept;
  categories = async () =>
    (await this.http.json<{ categories: { path: string; n: number }[] }>(`${V}/memory/categories`)).categories;
  kept = async (id: number) => (await this.http.json<{ kept: Kept }>(`${V}/memory/${id}`)).kept;
  keep = async (what: { itemId?: number; url?: string; category?: string }) =>
    (await this.http.json<{ kept: Kept }>(`${V}/memory`, { method: "POST", body: what, timeoutMs: 60_000 })).kept;
  changeKept = (id: number, change: { category?: string; note?: string }) =>
    this.http.json<void>(`${V}/memory/${id}`, { method: "PATCH", body: change });
  forget = (id: number) => this.http.json<void>(`${V}/memory/${id}`, { method: "DELETE" });
  highlight = (id: number, quote: string, note?: string) =>
    this.http.json<{ mark: Mark }>(`${V}/memory/${id}/marks`, { method: "POST", body: { quote, note } });
  removeMark = (id: number) => this.http.json<void>(`${V}/marks/${id}`, { method: "DELETE" });

  // Listening
  queue = async () => (await this.http.json<{ items: Article[] }>(`${V}/queue`)).items;
  enqueue = (ids: number[], next = false) =>
    this.http.json<void>(`${V}/queue`, { method: "POST", body: next ? { ids, after: 0 } : { ids } });
  dequeue = (id: number) => this.http.json<void>(`${V}/queue/${id}`, { method: "DELETE" });
  fillQueue = (minutes: number) => this.http.json<void>(`${V}/queue/fill`, { method: "POST", body: { minutes } });
  clearQueue = () => this.http.json<void>(`${V}/queue`, { method: "PUT", body: { ids: [] } });

  // Sources
  sources = async () => (await this.http.json<{ sources: Source[] }>(`${V}/sources`)).sources;
  previewSource = async (url: string) =>
    (
      await this.http.json<{ preview: SourcePreview }>(`${V}/sources/preview`, {
        method: "POST",
        body: { url },
        timeoutMs: 60_000,
      })
    ).preview;
  follow = async (source: { url: string; folder?: string; list?: string }) =>
    (await this.http.json<{ source: Source }>(`${V}/sources`, { method: "POST", body: source, timeoutMs: 60_000 }))
      .source;
  changeSource = (id: string, change: { name?: string; folder?: string }) =>
    this.http.json<void>(`${V}/sources/${seg(id)}`, { method: "PATCH", body: change });
  weighSource = (id: string, weight: number) =>
    this.http.json<void>(`${V}/sources/bulk`, { method: "POST", body: { ids: [id], weight } });
  unfollow = (id: string) => this.http.json<void>(`${V}/sources/${seg(id)}`, { method: "DELETE" });
  refresh = (id?: string) =>
    this.http.json<void>(id ? `${V}/sources/${seg(id)}/refresh` : `${V}/sources/refresh`, {
      method: "POST",
      timeoutMs: 60_000,
    });
  markSourceRead = (source: string, upTo: number) =>
    this.http.json<{ marked: number }>(`${V}/items/read`, { method: "POST", body: { source, upTo } });
  newestId = async (source: string) =>
    (await this.http.json<{ upTo: number }>(`${V}/items`, { query: { source, limit: 1 } })).upTo;

  // Rules, mutes, watchers
  rules = async () => (await this.http.json<{ rules: Rule[] }>(`${V}/rules`)).rules;
  pauseRule = (id: string, paused: boolean) =>
    this.http.json<void>(`${V}/rules/${seg(id)}`, { method: "PATCH", body: { paused } });
  removeRule = (id: string) => this.http.json<void>(`${V}/rules/${seg(id)}`, { method: "DELETE" });
  mutes = async () => (await this.http.json<{ mutes: Mute[] }>(`${V}/mutes`)).mutes;
  mute = (words: string, length: string) =>
    this.http.json<{ mute: Mute }>(`${V}/mutes`, { method: "POST", body: { words, for: length } });
  unmute = (id: string) => this.http.json<void>(`${V}/mutes/${seg(id)}`, { method: "DELETE" });
  watchers = async () => (await this.http.json<{ watchers: Watcher[] }>(`${V}/watchers`)).watchers;
  watch = (words: string, name?: string) =>
    this.http.json<{ watcher: Watcher }>(`${V}/watchers`, { method: "POST", body: name ? { words, name } : { words } });
  removeWatcher = (id: string) => this.http.json<void>(`${V}/watchers/${seg(id)}`, { method: "DELETE" });
  watcherSeen = (id: string) => this.http.json<void>(`${V}/watchers/${seg(id)}/seen`, { method: "POST" });

  stats = (period: string) =>
    this.http.json<Stats>(`${V}/stats`, {
      query: { period, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
    });
}
