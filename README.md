# OpenTodo Read for Raycast

An unofficial Raycast extension for [OpenTodo Read](https://read.open-todo.app), the self-hosted reader for feeds, sites, and podcasts. It is not affiliated with the OpenTodo project.

## Setup

OpenTodo Read and OpenTodo are two products with two servers, so there are two connections. Set them in the extension preferences.

| Preference | Needed | Value |
| --- | --- | --- |
| Read Server URL | yes | for example `https://read.example.com` |
| Read API Token | yes | `otr_…`, from OpenTodo Read: **Settings → Connected apps** |
| OpenTodo Server URL | for tasks | for example `https://todo.example.com` |
| OpenTodo API Token | for tasks | `ot_…` or `otw_…`, from OpenTodo: **Settings → Integrations → API tokens** |
| OpenTodo Workspace | no | limits the task commands to one workspace |
| AI Language | no | language of summaries and translations |

An OpenTodo token with the scope `read` can only search tasks. Adding and completing tasks needs `full`. A workspace token (`otw_…`) cannot read dates and labels in **Add Task**: the line becomes the title.

## Commands

| Command | What it does |
| --- | --- |
| Show Today's Five | the five of today with the reasons, more or less like this, choose again |
| Browse Articles | lists, folders, labels, watchers, sources, and full search |
| Search Memory | kept articles with highlights and notes |
| Show Listening Queue | fill, reorder, and clear what is lined up to hear |
| Manage Sources | refresh, rename, move, weigh, and unfollow |
| Follow Source | preview a site or feed, then follow it |
| Save Page | saves a URL or the clipboard to Later or the memory |
| Ask Your Articles | an answer with sources, from the articles or the memory |
| Manage Rules, Mutes, and Watchers | pause and remove rules, mute subjects, watch for words |
| Show Reading Statistics | 7 days, 30 days, 1 year, or all |
| Today's Five in Menu Bar | what is left of the five |
| Add Task, Search Tasks | OpenTodo tasks; for the full task manager, use a dedicated OpenTodo extension |
| Explore API | every operation of both REST APIs, read from your server's OpenAPI description |

**Explore API** asks before it sends anything but a `GET`. Operations with a lock work only in the web app, because the server refuses API tokens for them.

AI features need an AI set up in OpenTodo Read.

## Privacy

Requests go only to the servers you enter. Each token goes only to its own server, and redirects are not followed. There are no analytics. Pictures in articles are not loaded, so sources do not see that you read them.

## Development

```sh
npm install
npm run dev        # loads the extension into Raycast
npm test           # unit tests
npm run test:demo  # runs the client against the public OpenTodo demos
npm run lint
```

## License

MIT. The icon belongs to OpenTodo Read and is licensed under AGPL-3.0, see [NOTICE](NOTICE).
