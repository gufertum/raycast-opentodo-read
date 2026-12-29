import { Clipboard, LaunchProps, open, showToast, Toast } from "@raycast/api";
import { run } from "./components/common";
import { readApi } from "./connections";
import { findUrl } from "./lib/format";

export default async function SavePage(props: LaunchProps<{ arguments: Arguments.SavePage }>) {
  const { url: given, target } = props.arguments;
  // A given text that is no address is an error: the clipboard would save another page unnoticed.
  const url = findUrl(given || (await Clipboard.readText()));
  if (!url) {
    const title = given ? "This is not a web address" : "No web address in the clipboard";
    await showToast({ style: Toast.Style.Failure, title });
    return;
  }
  const api = readApi();
  const outcome = await run(
    `Saving ${new URL(url).hostname}`,
    async () => {
      if (target === "memory") {
        const kept = await api.keep({ url });
        return { title: kept.title, link: api.keptUrl(kept.id) };
      }
      const article = await api.savePage(url);
      return { title: article.title, link: api.articleUrl(article.id) };
    },
    target === "memory" ? "Kept in memory" : "Saved to Later",
  );
  if (!outcome.ok) return;
  outcome.toast.message = outcome.result.title;
  outcome.toast.primaryAction = { title: "Open in OpenTodo Read", onAction: () => open(outcome.result.link) };
}
