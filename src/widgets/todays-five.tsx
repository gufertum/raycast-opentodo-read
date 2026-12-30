import { Action, ActionPanel, Icon, launchCommand, LaunchType, openExtensionPreferences, Widget } from "@raycast/api";
import { useFive } from "../components/five";
import { minutesText } from "../lib/format";
import { errorMessage } from "../lib/http";

export default function TodaysFive() {
  const { five, left, isLoading, error, revalidate, markRead, openArticle } = useFive();
  const general = (
    <>
      <Action
        title="Show in Raycast"
        icon={Icon.List}
        onAction={() => launchCommand({ name: "todays-five", type: LaunchType.UserInitiated })}
      />
      <Action title="Refresh" icon={Icon.ArrowClockwise} onAction={() => revalidate()} />
    </>
  );
  const empty = error
    ? { title: "Could not load today's five", subtitle: errorMessage(error) }
    : five?.length
      ? { title: "All read for today", subtitle: "Nothing is left of today's five" }
      : { title: "Nothing for today", subtitle: "Your sources have no new articles" };
  return (
    <Widget.List
      isLoading={isLoading}
      layout={Widget.List.Layout.Rows}
      actions={
        <ActionPanel>
          {error && <Action title="Retry" icon={Icon.ArrowClockwise} onAction={() => revalidate()} />}
          {error && <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />}
          {general}
        </ActionPanel>
      }
    >
      <Widget.EmptyState {...empty} />
      {(error ? [] : left).map((article) => (
        <Widget.List.Item
          key={article.id}
          id={String(article.id)}
          title={article.title}
          subtitle={article.source}
          icon={article.why ? { value: Icon.Circle, tooltip: article.why } : Icon.Circle}
          accessories={article.minutes ? [{ text: minutesText(article.minutes), tooltip: "Reading time" }] : []}
          actions={
            <ActionPanel>
              <Action title="Open Article" icon={Icon.Globe} onAction={() => openArticle(article)} />
              <Action
                title="Mark as Read"
                icon={Icon.CheckCircle}
                onAction={async () => {
                  await markRead(article);
                }}
              />
              {general}
            </ActionPanel>
          }
        />
      ))}
    </Widget.List>
  );
}
