import { Tool } from "@raycast/api";
import { todoApi } from "../connections";

type Input = {
  /** The task in one line. It can name a date and time, #project, @label, and p1 (highest) to p4. */
  line: string;
  /** Details in Markdown, such as the address of an article. */
  description?: string;
};

export const confirmation: Tool.Confirmation<Input> = async ({ line, description }) => ({
  message: "Create this task in OpenTodo?",
  info: [
    { name: "Task", value: line },
    { name: "Details", value: description },
  ],
});

export default async function tool({ line, description }: Input) {
  const { task, problems } = await todoApi().quickAdd(line.trim(), description);
  return { id: task.id, title: task.title, due: task.due, problems };
}
