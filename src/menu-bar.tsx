import { Icon, launchCommand, LaunchType, MenuBarExtra, open, openExtensionPreferences, showHUD } from "@raycast/api";
import { useFive } from "./components/five";
import { readApi } from "./connections";
import { errorMessage } from "./lib/http";

/** A menu closes on a click, so a failure is shown over the screen. */
const act = (action: () => Promise<unknown>) => async () => {
  try {
    await action();
  } catch (error) {
    await showHUD(`OpenTodo Read: ${errorMessage(error)}`);
  }
};

export default function MenuBar() {
  const { five, left, isLoading, error, revalidate, openArticle } = useFive();
  return (
    <MenuBarExtra
      icon={Icon.Book}
      isLoading={isLoading}
      title={left.length > 0 ? String(left.length) : undefined}
      tooltip="OpenTodo Read: articles left of today's five"
    >
      {error && (
        <MenuBarExtra.Item title={errorMessage(error)} icon={Icon.Warning} onAction={openExtensionPreferences} />
      )}
      <MenuBarExtra.Section title="Today's Five">
        {five?.map((article) => (
          <MenuBarExtra.Item
            key={article.id}
            icon={article.read ? Icon.CheckCircle : Icon.Circle}
            title={article.title}
            subtitle={article.source}
            tooltip={article.why}
            onAction={act(() => openArticle(article))}
          />
        ))}
      </MenuBarExtra.Section>
      <MenuBarExtra.Section>
        <MenuBarExtra.Item
          title="Show in Raycast"
          icon={Icon.List}
          onAction={act(() => launchCommand({ name: "todays-five", type: LaunchType.UserInitiated }))}
        />
        <MenuBarExtra.Item
          title="Open OpenTodo Read"
          icon={Icon.Globe}
          onAction={act(() => open(readApi().http.baseUrl))}
        />
        <MenuBarExtra.Item title="Refresh" icon={Icon.ArrowClockwise} onAction={() => revalidate()} />
      </MenuBarExtra.Section>
    </MenuBarExtra>
  );
}
