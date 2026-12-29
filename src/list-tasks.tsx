import { Action, ActionPanel, Color, Icon, Keyboard, List } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import { useState } from "react";
import { Empty, PreferencesAction, run } from "./components/common";
import { todoApi } from "./connections";
import { localDate, type Task } from "./lib/todo";

const PRIORITY: Record<number, Color> = { 1: Color.Red, 2: Color.Orange, 3: Color.Blue };
const FILTERS = [
  { title: "All Open", value: "" },
  { title: "Today", value: "today" },
  { title: "Overdue", value: "overdue" },
  { title: "Priority 1", value: "p1" },
  { title: "Custom Query", value: "custom" },
];

const byDue = (a: Task, b: Task) =>
  (a.due?.date ?? "9999").localeCompare(b.due?.date ?? "9999") || a.priority - b.priority;

export default function ListTasks() {
  const [text, setText] = useState("");
  const [filter, setFilter] = useState("");
  const custom = filter === "custom";
  const query = custom ? text.trim() : filter;
  const { data, isLoading, error, revalidate } = usePromise((q: string) => todoApi().tasks(q), [query]);
  const { data: projects } = usePromise(async () => {
    const list = await todoApi().projects();
    return new Map(list.map((project) => [project.id, project.name]));
  });
  const today = localDate(new Date());

  async function complete(task: Task) {
    const outcome = await run("Completing", () => todoApi().setCompleted(task.id, true), "Completed");
    if (!outcome.ok) return;
    outcome.toast.message = task.title;
    outcome.toast.primaryAction = {
      title: "Undo",
      onAction: async () => {
        await run("Undoing", () => todoApi().setCompleted(task.id, false), "Open again");
        revalidate();
      },
    };
    revalidate();
  }

  return (
    <List
      isLoading={isLoading}
      filtering={!custom}
      throttle
      onSearchTextChange={setText}
      searchBarPlaceholder={custom ? "OpenTodo query, for example: p1 & today" : "Search open tasks"}
      searchBarAccessory={
        <List.Dropdown tooltip="Filter" onChange={setFilter}>
          {FILTERS.map(({ title, value }) => (
            <List.Dropdown.Item key={value} title={title} value={value} />
          ))}
        </List.Dropdown>
      }
    >
      <Empty error={error} title="No Tasks" />
      {data?.toSorted(byDue).map((task) => {
        const project = task.project_id ? projects?.get(task.project_id) : undefined;
        const due = task.due && [task.due.date, task.due.time].filter(Boolean).join(" ");
        return (
          <List.Item
            key={task.id}
            icon={{ source: Icon.Circle, tintColor: PRIORITY[task.priority] ?? Color.SecondaryText }}
            title={task.title}
            subtitle={project}
            keywords={project ? [project] : undefined}
            accessories={
              due ? [{ tag: { value: due, color: task.due!.date < today ? Color.Red : Color.SecondaryText } }] : []
            }
            actions={
              <ActionPanel>
                <Action.OpenInBrowser title="Open in OpenTodo" url={todoApi().taskUrl(task.id)} />
                <Action
                  title="Complete Task"
                  icon={Icon.CheckCircle}
                  shortcut={{ modifiers: ["cmd", "shift"], key: "e" }}
                  onAction={() => complete(task)}
                />
                <Action.CopyToClipboard title="Copy Title" content={task.title} />
                <Action
                  title="Reload"
                  icon={Icon.ArrowClockwise}
                  shortcut={Keyboard.Shortcut.Common.Refresh}
                  onAction={revalidate}
                />
                <PreferencesAction />
              </ActionPanel>
            }
          />
        );
      })}
    </List>
  );
}
