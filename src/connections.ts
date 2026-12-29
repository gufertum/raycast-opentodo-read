import { getPreferenceValues } from "@raycast/api";
import { ApiClient, ApiError } from "./lib/http";
import { ReadApi } from "./lib/read";
import { TodoApi } from "./lib/todo";

/** Two products, two servers: each has its own address and token, and never gets the other's. */
export function readApi(): ReadApi {
  const { readUrl, readToken, aiLanguage } = getPreferenceValues<Preferences>();
  return new ReadApi(new ApiClient({ baseUrl: readUrl, token: readToken }), aiLanguage || "en");
}

export function hasTodo(): boolean {
  const { todoUrl, todoToken } = getPreferenceValues<Preferences>();
  return Boolean(todoUrl?.trim() && todoToken?.trim());
}

export function todoApi(): TodoApi {
  const { todoUrl, todoToken, todoWorkspace } = getPreferenceValues<Preferences>();
  if (!todoUrl?.trim() || !todoToken?.trim()) {
    throw new ApiError(0, "invalid_config", "Enter the OpenTodo server URL and API token in the extension preferences");
  }
  return new TodoApi(new ApiClient({ baseUrl: todoUrl, token: todoToken }), todoWorkspace);
}
