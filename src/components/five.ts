import { getPreferenceValues, open } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { createHash } from "node:crypto";
import { readApi } from "../connections";
import type { Article } from "../lib/read";

/** Today's five for the menu bar and the widget, which show the last ones while new ones load. */
export function useFive() {
  const { serverUrl, apiToken } = getPreferenceValues<Preferences>();
  // Cache keys: another server or account never shows the articles of the last one. The token itself is not stored.
  const account = createHash("sha256").update(apiToken.trim()).digest("hex").slice(0, 16);
  const { data, isLoading, error, revalidate, mutate } = useCachedPromise(
    async (...[server]: [server: string, account: string]) => (server ? (await readApi().today()).picks : []),
    [serverUrl, account],
    { onError: () => undefined },
  );
  const markRead = (article: Article) =>
    mutate(readApi().setArticle(article.id, { read: true }), {
      optimisticUpdate: (five) => five?.map((one) => (one.id === article.id ? { ...one, read: true } : one)),
    });
  const openArticle = async (article: Article) => {
    await open(/^https?:/i.test(article.url) ? article.url : readApi().articleUrl(article.id));
    await markRead(article);
  };
  return {
    five: data,
    left: data?.filter((article) => !article.read) ?? [],
    isLoading,
    error,
    revalidate,
    markRead,
    openArticle,
  };
}
