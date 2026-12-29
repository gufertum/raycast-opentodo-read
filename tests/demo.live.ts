// Runs the client against the public demo, which gives every visitor a sandbox: npm run test:demo
import { expect, it } from "vitest";
import { ApiClient, ApiError } from "../src/lib/http";
import { buildPath, listOperations, type OpenApi } from "../src/lib/openapi";
import { articleMarkdown, keptMarkdown, laterTime, statsMarkdown } from "../src/lib/format";
import { ReadApi } from "../src/lib/read";
import { TodoApi } from "../src/lib/todo";

/** The demos make no API tokens, so the visitor's session cookie stands in for one. */
async function visitor(base: string, path: string, body: unknown = {}): Promise<ApiClient> {
  const signIn = await fetch(base + path, {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!signIn.ok) throw new Error(`No demo sandbox: HTTP ${signIn.status} ${await signIn.text()}`);
  const cookie = signIn.headers
    .getSetCookie()
    .map((line) => line.split(";")[0])
    .join("; ");
  const fetchImpl = ((url: string, init: RequestInit) => {
    const headers: Record<string, string> = {
      ...(init.headers as Record<string, string>),
      Cookie: cookie,
      Origin: base,
    };
    delete headers.Authorization;
    return fetch(url, { ...init, headers });
  }) as unknown as typeof fetch;
  return new ApiClient({ baseUrl: base, token: "none", fetchImpl });
}

it.concurrent("speaks the API of a real OpenTodo server", { timeout: 60_000 }, async () => {
  const base = "https://demo.open-todo.app";
  const status = (await (await fetch(`${base}/api/v1/auth/status`)).json()) as { demo: { token: string } };
  const http = await visitor(base, "/api/v1/demo/sandbox", { token: status.demo.token });
  const { workspaces } = await http.json<{ workspaces: { id: string; name: string }[] }>("/api/v1/workspaces");
  for (const api of [new TodoApi(http), new TodoApi(http, workspaces[0].name)]) {
    const line = "Raycast check tomorrow 9am p2 @raycast 10m/30m https://example.com/a";
    const { task, problems } = await api.quickAdd(line, "Details");
    // The demo has attachments switched off; everything else in the line must arrive.
    expect(problems).toEqual(["a link failed: Attachments is disabled on this demo instance."]);
    expect(task).toMatchObject({ title: "Raycast check", priority: 2, description: "Details" });
    expect(task.due?.time).toBe("09:00");
    expect((await api.tasks()).map((t) => t.id)).toContain(task.id);
    expect((await api.tasks("p2")).map((t) => t.id)).toContain(task.id);
    await api.setCompleted(task.id, true);
    expect((await api.tasks()).map((t) => t.id)).not.toContain(task.id);
    await api.setCompleted(task.id, false);
    expect((await api.tasks()).map((t) => t.id)).toContain(task.id);
    expect((await api.createPlain("Plain tomorrow p1")).title).toBe("Plain tomorrow p1");
    expect((await api.projects()).length).toBeGreaterThan(0);
  }
  for (const query of ["today", "overdue", "p1"]) await new TodoApi(http).tasks(query);
  expect(listOperations(await http.json<OpenApi>("/api/v1/openapi.json")).length).toBeGreaterThan(400);
});

it.concurrent("speaks the API of a real OpenTodo Read server", { timeout: 180_000 }, async () => {
  const api = new ReadApi(await visitor("https://demo-read.open-todo.app", "/api/v1/demo"), "en");
  const failures: string[] = [];
  const step = async <T>(name: string, action: () => Promise<T>): Promise<T | undefined> => {
    try {
      const result = await action();
      return result;
    } catch (error) {
      const code = error instanceof ApiError ? `${error.status} ${error.code}: ${error.message}` : String(error);
      // The demo switches some routes off, and the explorer calls below lack their input.
      const expected = code.startsWith("403 demo") || (name.startsWith("explorer") && /^40[04] /.test(code));
      if (!expected) failures.push(`${name}: ${code}`);
    }
  };

  const today = (await step("today", () => api.today()))!;
  expect(today.picks.length).toBeGreaterThan(0);
  const [first, second] = today.picks;
  for (const shelf of ["unread", "all", "later", "toread", "recent", "read", "new", "listening", "episodes"])
    await step(`show:${shelf}`, () => api.articles(`show:${shelf}`));
  for (const shelf of ["edition", "explore", "halfway"])
    await step(`show:${shelf}`, () => api.articles(`show:${shelf}`));
  const page = (await step("page 1", () => api.articles("show:all", "", undefined, 5)))!;
  const next = (await step("page 2", () => api.articles("show:all", "", page.next, 5)))!;
  expect(next.items[0].id).not.toBe(page.items[0].id);
  const sources = (await step("sources", () => api.sources()))!;
  const labels = (await step("labels", () => api.labels()))!;
  await step("folder", () => api.articles(`folder:${sources[0].folder}`, "the"));
  await step("source", () => api.articles(`source:${sources[0].id}`));
  if (labels[0]) await step("label", () => api.articles(`label:${labels[0].label}`));
  expect(articleMarkdown((await step("article", () => api.article(first.id)))!)).toContain("# ");
  await step("similar", () => api.similar(first.id));
  await step("summary", () => api.summary(second.id));
  await step("translate", () => api.translate(second.id));
  await step("ask", () => api.ask("What is new?"));

  const read = (await step("bulk read", () => api.bulk([first.id], { do: "read" })))!;
  await step("undo", () => api.undoBulk(read.undo));
  for (const when of ["someday", "tomorrow", "weekend", "week"] as const)
    await step(`later ${when}`, () => api.bulk([first.id], { do: "later", until: laterTime(when) }));
  await step("take back", () => api.setArticle(first.id, { later: "" }));
  await step("label on", () => api.bulk([first.id], { do: "label", label: "Raycast Test" }));
  await step("label off", () => api.bulk([first.id], { do: "unlabel", label: "Raycast Test" }));
  await step("skip", () => api.bulk([first.id], { do: "skip" }));
  await step("new", () => api.bulk([first.id], { do: "new" }));
  await step("feedback", () => api.feedback(second.id, true));
  await step("choose again", () => api.chooseAgain());

  await step("enqueue", () => api.enqueue([first.id]));
  await step("enqueue next", () => api.enqueue([second.id], true));
  expect((await step("queue", () => api.queue()))!.map((a) => a.id)).toEqual([second.id, first.id]);
  await step("dequeue", () => api.dequeue(first.id));
  await step("fill", () => api.fillQueue(30));
  await step("clear", () => api.clearQueue());

  const kept = (await step("keep", () => api.keep({ itemId: second.id, category: "Test" })))!;
  await step("change kept", () => api.changeKept(kept.id, { category: "Test/Two", note: "A note" }));
  const full = (await step("kept", () => api.kept(kept.id)))!;
  expect(keptMarkdown(full)).toContain("A note");
  const words = (full.content ?? "").replace(/<[^>]+>/g, " ").match(/[A-Za-z]{4,} [A-Za-z]{4,}/)?.[0] ?? "the";
  const mark = await step("highlight", () => api.highlight(kept.id, words));
  await step("memory", () => api.memory("", "Test"));
  await step("categories", () => api.categories());
  await step("ask memory", () => api.askMemory("news"));
  if (mark) await step("remove highlight", () => api.removeMark(mark.mark.id));
  await step("forget", () => api.forget(kept.id));

  await step("rename", () => api.changeSource(sources[0].id, { name: "Renamed", folder: "Moved" }));
  await step("weigh", () => api.weighSource(sources[0].id, 1));
  await step("mark source read", async () => api.markSourceRead(sources[0].id, await api.newestId(sources[0].id)));
  await step("refresh", () => api.refresh(sources[0].id));
  await step("refresh all", () => api.refresh());
  await step("preview source", () => api.previewSource("https://xkcd.com/atom.xml"));
  await step("unfollow", () => api.unfollow(sources[0].id));
  await step("follow", () => api.follow({ url: sources[0].url, folder: "Fun" }));
  await step("save page", () => api.savePage("https://example.com/"));
  await step("full page", () => api.fullPage(second.id));

  await step("rules", () => api.rules());
  const muted = await step("mute", () => api.mute("raycasttest", "day"));
  await step("mutes", () => api.mutes());
  if (muted) await step("unmute", () => api.unmute(muted.mute.id));
  const watcher = await step("watch", () => api.watch("raycasttest", ""));
  await step("watchers", () => api.watchers());
  if (watcher) {
    await step("watched", () => api.articles(`watcher:${watcher.watcher.id}`));
    await step("seen", () => api.watcherSeen(watcher.watcher.id));
    await step("remove watcher", () => api.removeWatcher(watcher.watcher.id));
  }
  for (const period of ["7", "30", "365", "all"])
    expect(statsMarkdown((await step(`stats ${period}`, () => api.stats(period)))!)).toContain("Arrived");

  const description = await api.http.json<OpenApi>("/api/v1/openapi.json");
  const plain = listOperations(description).filter(
    (o) => o.method === "GET" && o.tokenAllowed && !o.parameters.some((p) => p.in === "path"),
  );
  for (const operation of plain) {
    if (operation.path.includes("/oidc/")) continue;
    await step(`explorer ${operation.id}`, () => api.http.raw(buildPath(operation, {})));
  }
  expect(failures).toEqual([]);
});
