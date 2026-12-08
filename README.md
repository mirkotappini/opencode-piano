# opencode-piano

A durable work-plan panel for the [OpenCode](https://opencode.ai) TUI.

The built-in todo list belongs to one session, disappears when the session has no
pending items, and dies with the session. `opencode-piano` reads a markdown file
in your project (`.agents/plan.md`) and shows the plan of the session
you are looking at: what is done, what is in progress, what comes next.

- **Sidebar section**: `PIANO · OrcaPad 4/13` plus the three closest steps.
  `/plan expand` opens the full list (done steps included) in a scrollable box.
- **Panel**: `/plan` opens the numbered list, with the project directory.
- **Commands**: `/plan done N`, `/plan start N`, `/plan add text`,
  `/plan expand`, `/plan collapse`, `/plan fatti`, `/plan use <repo>`, `/plan off`.
- **Done steps are grouped on top**: expanded starts with a `▶ ✓ Fatto (N)` toggle,
  then the open steps; a plan with nothing open keeps a `✓ … N/N · tutto fatto` line instead of
  disappearing.

If there is no plan for the session, the sidebar still shows a one-line `/plan`
hint — with `/plan use <repo>` when there is no candidate project to choose
from. It never uses another session's link.

## Install

This is a TUI-only plugin: one `tui.tsx` file, no build step.

```sh
git clone https://github.com/mirkotappini/opencode-piano \
  ~/.config/opencode/plugins/opencode-piano
```

OpenCode discovers every directory under `<global-config>/plugins/` that exposes a
`tui.tsx` (or `tui.ts`), so nothing else is needed. Reload the TUI if it was
already running (`/reload`, or restart it).

If you prefer an explicit entry, point `cli.json` at the directory:

```json title="~/.config/opencode/cli.json"
{
  "plugins": ["./plugins/opencode-piano/tui.tsx"]
}
```

Requirements: OpenCode 2.x with the TUI plugin API (`solid-js` is provided by the
host).

## The plan file

`<project root>/.agents/plan.md`, a plain markdown checklist. Starting from the
session directory and walking up, the plugin treats the first directory with
either `.git` or `.agents/plan.md` as the project root. A plan can live outside
Git, for example in a game design folder or a document set:

```md
# Piano — OrcaPad (Android + iOS)

## Adesso
- [~] Checklist on-device dei piatti (repo `docs/PLATES.md` §4)
- [ ] Decidere `applicationId` e package Java

## Fatto
- [x] App rinominata e branding rimosso
- [x] Schermata Licenze su Android

## Dopo
- [ ] Parità iOS
- [!] Bloccato: serve il dispositivo collegato
```

| Marker | Meaning in the panel |
| ------ | -------------------- |
| `- [ ]` | pending (`·`, light blue) |
| `- [~]` | in progress, or the next pending step (`▸`, amber) |
| `- [x]` | done (`✓`, green) |
| `- [!]` | blocked (`!`) |

The counter is `done/total`. Markdown emphasis (`**bold**`, backticks) is stripped
for display; everything else is rendered as text. Steps keep their file order, and
`/plan done N` / `/plan start N` use the position in that order (the panel shows
the numbers).

## How a session gets its plan

The plugin checks three sources, in order:

1. an explicit link for that session (`/plan use <repo>`, persisted);
2. the project root that contains the session's working directory;
3. a read-only suggestion from the project that appears most often in this
   session's tool inputs (at least two mentions), if it has a plan.

`$HOME` and `/` are not picked as project roots by automatic discovery. A
suggested plan must be linked with `/plan use <repo>` before `done`, `start`, or
`add` can modify it. The panel gives the absolute path for linking a suggestion,
so projects with the same name stay distinct. `/plan off` removes the explicit
link for the current session, so the plugin falls back to the remaining sources.

## Notes

- UI strings are in Italian; the plan format is language-agnostic.
- The plugin only writes to the plan file (`done`, `start`, `add`); the agent
  normally keeps it updated while it works.
- `tui.tsx` is the whole implementation. The plan view refreshes every 1.5 s;
  there are no dependencies beyond the host.

## License

MIT — see [LICENSE](./LICENSE).
