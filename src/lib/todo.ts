import { ApiError, errorMessage, idempotencyKey, type ApiClient } from "./http";

export interface Task {
  id: string;
  title: string;
  description?: string;
  priority: number;
  project_id?: string | null;
  due?: { date: string; time?: string } | null;
  deadline?: string | null;
  completed_at?: number | null;
  deleted_at?: number | null;
}
export interface Project {
  id: string;
  name: string;
}
interface Workspace {
  id: string;
  name: string;
}
interface TodoLabel {
  id: string;
  name: string;
  workspace_id?: string | null;
}
interface ParsedLine {
  title: string;
  fields: Record<string, unknown> & {
    labels?: { id?: string; name: string }[];
    spent_minutes?: number;
    reminders?: { kind: string; offset_minutes?: number; date?: string; time?: string }[];
    links?: string[];
  };
}

const V = "/api/v1";
const pad = (n: number) => String(n).padStart(2, "0");
export const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export interface AddedTask {
  task: Task;
  /** What was asked for but did not happen; the task itself exists. */
  problems: string[];
}

export class TodoApi {
  private workspaceId?: Promise<string | undefined>;

  constructor(
    readonly http: ApiClient,
    private readonly workspaceName = "",
  ) {}

  taskUrl = (id: string) => `${this.http.baseUrl}/task/${encodeURIComponent(id)}`;

  /** The ID of the workspace in the preferences; an unknown name is an error, never another workspace. */
  private workspace(): Promise<string | undefined> {
    const wanted = this.workspaceName.trim().toLowerCase();
    if (!wanted) return Promise.resolve(undefined);
    this.workspaceId ??= this.http.json<{ workspaces: Workspace[] }>(`${V}/workspaces`).then(({ workspaces }) => {
      const found = workspaces.find((w) => w.id.toLowerCase() === wanted || w.name.toLowerCase() === wanted);
      if (!found) throw new ApiError(0, "invalid_config", `There is no OpenTodo workspace "${this.workspaceName}"`);
      return found.id;
    });
    return this.workspaceId;
  }

  /** Open tasks, or those of an OpenTodo filter query such as `p1 & today`. */
  async tasks(query = ""): Promise<Task[]> {
    const workspace_id = await this.workspace();
    const { tasks } = query
      ? await this.http.json<{ tasks: Task[] }>(`${V}/tasks/query`, { method: "POST", body: { query, workspace_id } })
      : await this.http.json<{ tasks: Task[] }>(`${V}/tasks`, { query: { workspace_id } });
    return tasks.filter((task) => !task.completed_at && !task.deleted_at);
  }

  projects = async () => (await this.http.json<{ projects: Project[] }>(`${V}/projects`)).projects;

  setCompleted = (id: string, completed: boolean) =>
    this.http.json<Task>(`${V}/tasks/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: { completed_at: completed ? Date.now() : null },
    });

  private create = <T>(collection: string, body: unknown) =>
    this.http.json<T>(`${V}/${collection}`, { method: "POST", body, headers: idempotencyKey() });

  /** A task with the title as it is, without reading dates or labels in it. */
  async createPlain(title: string, description?: string): Promise<Task> {
    const workspace_id = await this.workspace();
    return this.create<Task>("tasks", { title, description, workspace_id });
  }

  async quickAdd(line: string, description?: string, now = new Date()): Promise<AddedTask> {
    const problems: string[] = [];
    let parsed: ParsedLine;
    try {
      parsed = await this.http.json<ParsedLine>(`${V}/quick-add/parse`, {
        method: "POST",
        body: { line, today: localDate(now), now: localTime(now) },
      });
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== "token_restricted") throw error;
      const task = await this.createPlain(line, description);
      return { task, problems: ["dates and labels were not read: the token is limited to workspaces"] };
    }
    const { labels = [], spent_minutes, reminders = [], links = [], ...fields } = parsed.fields;
    const workspace_id = await this.workspace();

    const labelIds: string[] = [];
    if (labels.length > 0) {
      // The parser reads the labels of every workspace: with one chosen, take only its own.
      const known = workspace_id
        ? (await this.http.json<{ labels: TodoLabel[] }>(`${V}/labels`)).labels.filter(
            (label) => label.workspace_id === workspace_id,
          )
        : [];
      for (const label of labels) {
        const id = workspace_id
          ? known.find((other) => other.name.toLowerCase() === label.name.toLowerCase())?.id
          : label.id;
        labelIds.push(id ?? (await this.create<TodoLabel>("labels", { name: label.name, workspace_id })).id);
      }
    }
    const task = await this.create<Task>("tasks", {
      ...fields,
      title: parsed.title || line,
      description,
      // The server ignores the workspace of a task that has a project.
      workspace_id: fields.project_id ? undefined : workspace_id,
      labels: labelIds.length > 0 ? labelIds : undefined,
    });

    const attempt = async (what: string, action: () => Promise<unknown>) => {
      try {
        await action();
      } catch (error) {
        problems.push(`${what} failed: ${errorMessage(error)}`);
      }
    };
    for (const reminder of reminders) {
      const { kind, offset_minutes, date, time } = reminder;
      const body =
        kind === "absolute"
          ? { task_id: task.id, kind, fire_at: new Date(`${date}T${time ?? "09:00"}:00`).getTime() }
          : { task_id: task.id, kind, offset_minutes };
      await attempt("a reminder", () => this.create("reminders", body));
    }
    for (const url of links) {
      await attempt("a link", () =>
        this.http.json(`${V}/tasks/${encodeURIComponent(task.id)}/attachments`, { method: "POST", body: { url } }),
      );
    }
    if (spent_minutes) {
      const endedAt = now.getTime();
      await attempt("the time entry", () =>
        this.http.json(`${V}/time-entries`, {
          method: "POST",
          body: { taskId: task.id, startedAt: endedAt - spent_minutes * 60_000, endedAt },
        }),
      );
    }
    return { task, problems };
  }
}
