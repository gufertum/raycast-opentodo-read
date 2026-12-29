import { Tool } from "@raycast/api";
import { readApi } from "../connections";
import type { BulkChange } from "../lib/read";

type Input = {
  /** The IDs of the articles, from get-todays-five or search-articles. */
  ids: number[];
  /** read, new (unread as if never opened), later, skip, keep (in the memory), label, or unlabel. */
  change: "read" | "new" | "later" | "skip" | "keep" | "label" | "unlabel";
  /** Only for label and unlabel: the label's name. */
  label?: string;
  /** Only for later: an RFC 3339 time within a year, or someday. Default someday. */
  until?: string;
};

export const confirmation: Tool.Confirmation<Input> = async ({ ids, change, label, until }) => {
  const api = readApi();
  const names = await Promise.all(ids.slice(0, 5).map(async (id) => (await api.article(id)).title));
  return {
    message: `Change ${ids.length} article${ids.length === 1 ? "" : "s"}?`,
    info: [
      { name: "Change", value: [change, label, until].filter(Boolean).join(" ") },
      { name: "Articles", value: names.join(", ") + (ids.length > 5 ? `, and ${ids.length - 5} more` : "") },
    ],
  };
};

export default async function tool({ ids, change, label, until }: Input) {
  let body: BulkChange;
  if (change === "label" || change === "unlabel") {
    if (!label?.trim()) throw new Error("A label is needed");
    body = { do: change, label: label.trim() };
  } else if (change === "later") body = { do: change, until: until || "someday" };
  else body = { do: change };
  return { changed: (await readApi().bulk(ids, body)).changed };
}
