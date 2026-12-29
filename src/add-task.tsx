import { LaunchProps, open } from "@raycast/api";
import { run } from "./components/common";
import { todoApi } from "./connections";

export default async function AddTask(props: LaunchProps<{ arguments: Arguments.AddTask }>) {
  const outcome = await run("Adding task", () => todoApi().quickAdd(props.arguments.text.trim()), "Task added");
  if (!outcome.ok) return;
  const { task, problems } = outcome.result;
  outcome.toast.message = [task.title, ...problems].join(" · ");
  outcome.toast.primaryAction = { title: "Open in OpenTodo", onAction: () => open(todoApi().taskUrl(task.id)) };
}
