import { Action, ActionPanel, Icon, Keyboard, List } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import { ArticleItem } from "./components/article";
import { confirm, Empty, run } from "./components/common";
import { readApi } from "./connections";

export default function ListeningQueue() {
  const { data, isLoading, error, revalidate } = usePromise(() => readApi().queue());
  const act = async (title: string, action: () => Promise<unknown>, done: string) => {
    if ((await run(title, action, done)).ok) revalidate();
  };
  const fill = (
    <ActionPanel.Submenu title="Fill with Episodes" icon={Icon.Plus} shortcut={Keyboard.Shortcut.Common.New}>
      {[15, 30, 60, 120].map((minutes) => (
        <Action
          key={minutes}
          title={`${minutes} Minutes`}
          onAction={() => act("Filling", () => readApi().fillQueue(minutes), "Queue filled")}
        />
      ))}
    </ActionPanel.Submenu>
  );
  return (
    <List isLoading={isLoading} searchBarPlaceholder="Filter the queue">
      <Empty error={error} title="Nothing Lined Up">
        {fill}
      </Empty>
      {data?.map((article) => (
        <ArticleItem
          key={article.id}
          article={article}
          reload={revalidate}
          extra={
            <ActionPanel.Section title="Queue">
              {article.enclosureUrl && article.enclosureType?.startsWith("audio/") && (
                <Action.OpenInBrowser title="Play Episode in Browser" icon={Icon.Play} url={article.enclosureUrl} />
              )}
              {fill}
              <Action
                title="Remove from Queue"
                icon={Icon.MinusCircle}
                shortcut={Keyboard.Shortcut.Common.Remove}
                onAction={() => act("Removing", () => readApi().dequeue(article.id), "Removed")}
              />
              <Action
                title="Clear Queue"
                icon={Icon.Trash}
                style={Action.Style.Destructive}
                onAction={async () => {
                  if (!(await confirm("Clear the queue?", "Nothing is marked as heard.", "Clear"))) return;
                  await act("Clearing", () => readApi().clearQueue(), "Queue cleared");
                }}
              />
            </ActionPanel.Section>
          }
        />
      ))}
    </List>
  );
}
