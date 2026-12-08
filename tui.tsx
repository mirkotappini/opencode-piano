// Piano — stato di un piano durevole, per repo, legato alla singola sessione.
//
// Fonte di verità: <repo>/.agents/plan.md con checkbox markdown:
//   - [ ] da fare      - [~] in corso      - [x] fatto      - [!] bloccato
//
// A quale repo appartiene la sessione? Non alla sua cwd (spesso è $HOME), non
// all'ultimo repo toccato in assoluto: si guardano i file che *questa* sessione
// ha aperto o modificato nei suoi tool. Se non basta, `/plan use <repo>`
// collega il piano a mano (e resta collegato).

import { ErrorBoundary, For, Show, createMemo, createSignal } from "solid-js"
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from "node:fs"
import { basename, dirname, isAbsolute, join } from "node:path"
import { homedir } from "node:os"

const PLAN_REL = join(".agents", "plan.md")
const HOME = homedir()
const POLL_MS = 1500
const ROOT_TTL_MS = 10_000
const SCAN_MESSAGES = 120

type Status = "pending" | "active" | "done" | "blocked"

type Step = { line: number; status: Status; text: string }

type Plan = {
  root: string
  title?: string
  steps: Step[]
  done: number
  total: number
  remaining: number
  current?: Step
}

const STEP_RE = /^\s*[-*]\s*\[([ xX~!])\]\s+(.*\S)\s*$/
const TITLE_RE = /^#\s+(.*\S)\s*$/
const GLYPH: Record<Status, string> = { done: "✓", active: "▸", pending: "·", blocked: "!" }

function toStatus(ch: string): Status {
  if (ch === "x" || ch === "X") return "done"
  if (ch === "~") return "active"
  if (ch === "!") return "blocked"
  return "pending"
}

function planTitle(text: string) {
  const heading = text.split("\n").find((line) => TITLE_RE.test(line))
  if (!heading) return undefined
  const title = TITLE_RE.exec(heading)![1].replace(/^piano\s*[—:-]\s*/i, "")
  return title || undefined
}

function parsePlan(text: string, root: string): Plan {
  const steps: Step[] = []
  text.split("\n").forEach((line, index) => {
    const match = STEP_RE.exec(line)
    if (!match) return
    steps.push({ line: index, status: toStatus(match[1]), text: match[2] })
  })
  const done = steps.filter((step) => step.status === "done").length
  return {
    root,
    title: planTitle(text),
    steps,
    done,
    total: steps.length,
    remaining: steps.length - done,
    current:
      steps.find((step) => step.status === "active") ?? steps.find((step) => step.status === "pending"),
  }
}

// Solo esiti positivi: un piano creato mentre la TUI è aperta deve comparire.
// Le voci scadono dopo ROOT_TTL_MS, così un piano più vicino (repo/sub/.agents/
// plan.md) subentra al padre senza riavviare la TUI.
const rootCache = new Map<string, { root: string; at: number }>()

function canonical(path: string): string {
  try {
    return realpathSync(path)
  } catch {
    return path
  }
}

// $HOME e / non sono progetti: un piano che vive lì non appartiene a nessuna sessione.
function protectedDir(directory: string): boolean {
  return directory === "/" || directory === canonical(HOME)
}

// Radice del progetto di una cartella: il repo git più vicino, oppure la prima
// cartella con un .agents/plan.md proprio. La risalita si ferma *prima* di
// accettare $HOME o /, anche quando lì esiste un piano.
function planRoot(directory?: string): string | undefined {
  if (!directory) return undefined
  let current = canonical(directory)
  if (protectedDir(current)) return undefined
  const cached = rootCache.get(directory)
  if (cached && Date.now() - cached.at < ROOT_TTL_MS) return cached.root
  let found: string | undefined
  for (let depth = 0; depth < 16; depth += 1) {
    if (existsSync(join(current, ".git")) || existsSync(join(current, PLAN_REL))) {
      found = current
      break
    }
    const parent = dirname(current)
    if (parent === current || protectedDir(parent)) break
    current = parent
  }
  if (found) rootCache.set(directory, { root: found, at: Date.now() })
  return found
}

function planPath(root: string) {
  return join(root, PLAN_REL)
}

function modified(file: string) {
  try {
    return statSync(file).mtimeMs
  } catch {
    return 0
  }
}

function readPlanAt(root: string): Plan | undefined {
  const file = planPath(root)
  if (!existsSync(file)) return undefined
  try {
    const plan = parsePlan(readFileSync(file, "utf8"), root)
    return plan.total > 0 ? plan : undefined
  } catch {
    return undefined
  }
}

function clip(value: string, width = 34) {
  const text = value.replace(/\s+/g, " ").trim()
  if (text.length <= width) return text
  return text.slice(0, Math.max(1, width - 1)).trimEnd() + "…"
}

// Le checkbox arrivano da markdown: asterischi e backtick sono rumore in una
// riga di sidebar.
function plain(value: string) {
  return value.replace(/\*\*/g, "").replace(/`/g, "").replace(/\s+/g, " ").trim()
}

function color(api: any, status: Status) {
  const text = api.theme?.text
  if (status === "active") return text?.feedback?.warning?.base ?? text?.base
  if (status === "blocked") return text?.feedback?.error?.base ?? text?.base
  if (status === "done") return text?.feedback?.success?.base ?? text?.muted
  return text?.feedback?.info?.base ?? text?.muted ?? text?.base
}

function available(root: string): string[] {
  const out: string[] = []
  try {
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith(".") || entry.name === "node_modules") continue
      const child = join(root, entry.name)
      if (existsSync(join(child, ".git")) && existsSync(planPath(child))) out.push(child)
    }
  } catch {}
  return out.sort((a, b) => modified(planPath(b)) - modified(planPath(a)))
}

export default {
  id: "piano",
  async setup(api: any) {
    const [refresh, setRefresh] = createSignal(0)
    const [links, setLinks] = api.storage.store("links", { initial: {} as Record<string, string> })
    const [expanded, setExpanded] = createSignal(false)
    const [showDone, setShowDone] = createSignal(false)
    const timer = setInterval(() => setRefresh((value) => value + 1), POLL_MS)

    function directoryOf(sessionID?: string): string | undefined {
      try {
        const session = sessionID ? api.data.session.get(sessionID) : undefined
        const directory = session?.location?.directory ?? session?.directory
        if (directory) return directory
      } catch {}
      try {
        const location = api.location ?? api.data.location.default()
        if (location?.directory) return location.directory
      } catch {}
      return undefined
    }

    const PATH_RE = /\/(?:home|Users|srv|opt|mnt)\/[^\s"'`;|&()]+/g
    // Gli esiti positivi durano un po' (scandire i messaggi costa); i negativi
    // solo un giro di poll, così un piano creato a TUI aperta compare subito.
    const suggestions = new Map<string, { root?: string; at: number }>()

    function messageList(sessionID: string): any[] {
      try {
        const store = api.data?.session?.message
        if (!store?.list) return []
        const raw = store.list(sessionID)
        if (Array.isArray(raw)) return raw
        if (Array.isArray(raw?.data)) return raw.data
        return []
      } catch {
        return []
      }
    }

    // Percorsi citati nei *tool* della sessione (non nel testo): sono quelli che
    // dicono su quale repo si sta lavorando. Come i messaggi, anche le parts si
    // leggono dalla più recente: l'ordine restituito è dal tocco più recente.
    const LIMIT = 120
    function toolPaths(messages: any[]): string[] {
      const out: string[] = []
      for (const message of messages.slice().reverse()) {
        const parts = message?.content ?? message?.parts ?? []
        if (!Array.isArray(parts)) continue
        for (const part of parts.slice().reverse()) {
          if (part?.type !== "tool") continue
          const input = part?.state?.input ?? part?.input ?? {}
          for (const key of ["filePath", "path", "directory", "cwd", "pattern", "command"]) {
            const value = input?.[key]
            if (typeof value !== "string") continue
            const matches = value.match(PATH_RE)
            if (!matches) continue
            for (const match of matches) {
              if (out.length >= LIMIT) return out
              out.push(match.replace(/[.,:]+$/, ""))
            }
          }
        }
      }
      return out
    }

    // Proposta automatica (sola lettura): il repo che compare più spesso nei
    // tool di questa sessione e che abbia davvero un piano. Almeno due
    // occorrenze; a parità vince il più recente (toolPaths parte dal recente).
    // Non viene mai usata per scrivere.
    function suggestedRoot(sessionID?: string): string | undefined {
      if (!sessionID) return undefined
      const cached = suggestions.get(sessionID)
      const now = Date.now()
      if (cached && now - cached.at < (cached.root ? 10_000 : POLL_MS)) return cached.root
      const votes = new Map<string, number>()
      for (const candidate of toolPaths(messageList(sessionID))) {
        const found = planRoot(candidate)
        if (!found || !existsSync(planPath(found))) continue
        votes.set(found, (votes.get(found) ?? 0) + 1)
      }
      // L'ordine di inserimento è quello del primo tocco, dal più recente: a
      // parità di voti basta non sostituire chi è già davanti.
      let root: string | undefined
      let best = 1
      for (const [candidate, count] of votes) {
        if (count > best) {
          root = candidate
          best = count
        }
      }
      suggestions.set(sessionID, { root, at: now })
      return root
    }

    type RootInfo = { root?: string; source?: "link" | "project" | "suggested" }

    function resolveRootInfo(sessionID?: string): RootInfo {
      const linked = sessionID ? links[sessionID] : undefined
      if (linked && existsSync(planPath(linked))) return { root: linked, source: "link" }
      const project = planRoot(directoryOf(sessionID))
      if (project && existsSync(planPath(project))) return { root: project, source: "project" }
      const suggested = suggestedRoot(sessionID)
      if (suggested) return { root: suggested, source: "suggested" }
      return {}
    }

    function resolveRoot(sessionID?: string): string | undefined {
      return resolveRootInfo(sessionID).root
    }

    function read(sessionID?: string): Plan | undefined {
      const root = resolveRoot(sessionID)
      return root ? readPlanAt(root) : undefined
    }

    type WriteResult = { ok: boolean; suggested?: string }

    // Un piano suggerito non si modifica: il comando esatto è il percorso
    // assoluto, così non si può finire su un'omonima da un'altra radice.
    function suggestedHint(root: string) {
      return `Piano: suggerito, non collegato — /plan use ${root} per collegarlo e poterlo modificare`
    }

    function write(
      sessionID: string | undefined,
      mutate: (lines: string[], root: string) => string[],
    ): WriteResult {
      const info = resolveRootInfo(sessionID)
      if (info.source === "suggested") return { ok: false, suggested: info.root! }
      const root = info.root
      if (!root) return { ok: false }
      const file = planPath(root)
      const lines = existsSync(file) ? readFileSync(file, "utf8").split("\n") : ["# Piano", ""]
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, mutate(lines, root).join("\n"), "utf8")
      setRefresh((value) => value + 1)
      return { ok: true }
    }

    function activeSession() {
      try {
        const route = api.ui.router.current()
        if (route?.type === "session") return route.sessionID
      } catch {}
      return undefined
    }

    function link(sessionID: string | undefined, argument: string) {
      const directory = directoryOf(sessionID)
      const trimmed = argument.trim()
      const name = trimmed.replace(/\/+$/, "")
      const absolute = isAbsolute(trimmed)
      // Un percorso inesistente non risale ai genitori: altrimenti un refuso
      // finirebbe sul piano corrente. La risalita vale solo per ciò che esiste
      // (una sottocartella di un repo con piano resta supportata).
      const resolve = (path: string): string | undefined => {
        if (!path) return undefined
        if (existsSync(planPath(path))) return path
        if (!existsSync(path)) return undefined
        const root = planRoot(path)
        return root && existsSync(planPath(root)) ? root : undefined
      }
      let target: string | undefined
      if (absolute) target = resolve(name)
      else if (directory) target = resolve(join(directory, name))
      if (!target && !absolute && directory)
        target = available(directory).find((path) => basename(path) === name)
      if (!target || !existsSync(planPath(target)))
        return api.ui.toast.show({ message: `Piano: nessun piano per «${argument}»`, variant: "error" })
      if (sessionID) setLinks((draft: Record<string, string>) => void (draft[sessionID] = target!))
      api.ui.toast.show({ message: `Piano: questa sessione segue ${basename(target)}`, variant: "success" })
      setRefresh((value) => value + 1)
    }

    async function command(input?: string) {
      const sessionID = activeSession()
      const argument = (input ?? "").trim()
      if (!argument) return api.ui.panel.open("piano")
      const [verb, ...rest] = argument.split(/\s+/)
      if (verb === "use" || verb === "usa") {
        // Argomento letterale: rest.join(" ") normalizzerebbe spazi ripetuti
        // dentro un percorso esatto.
        const name = argument.slice(verb.length).trim()
        if (!name) return api.ui.toast.show({ message: "Uso: /plan use <repo>", variant: "error" })
        return link(sessionID, name)
      }
      if (verb === "expand" || verb === "piu" || verb === "collapse" || verb === "meno") {
        const open = verb === "expand" || verb === "piu"
        setExpanded(open)
        return api.ui.toast.show({ message: `Piano: ${open ? "espanso" : "compresso"}`, variant: "success" })
      }
      if (verb === "fatti" || verb === "done-list") {
        setShowDone(!showDone())
        setExpanded(true)
        return
      }
      if (verb === "off" || verb === "scollega") {
        if (sessionID) setLinks((draft: Record<string, string>) => void delete draft[sessionID])
        return api.ui.toast.show({ message: "Piano: sessione scollegata", variant: "success" })
      }
      if (verb === "add" || verb === "aggiungi") {
        const text = rest.join(" ").trim()
        if (!text) return api.ui.toast.show({ message: "Uso: /plan add <testo>", variant: "error" })
        const result = write(sessionID, (lines) => {
          const body = [...lines]
          while (body.length > 0 && body[body.length - 1].trim() === "") body.pop()
          return [...body, `- [ ] ${text}`, ""]
        })
        if (result.suggested)
          return api.ui.toast.show({ message: suggestedHint(result.suggested), variant: "error" })
        return api.ui.toast.show({
          message: result.ok ? `Piano: aggiunto «${text}»` : "Piano: nessun piano collegato a questa sessione",
          variant: result.ok ? "success" : "error",
        })
      }
      if (verb === "done" || verb === "fatto" || verb === "start" || verb === "inizia") {
        const position = Number.parseInt(rest[0] ?? "", 10)
        if (!Number.isFinite(position))
          return api.ui.toast.show({ message: `Uso: /plan ${verb} N`, variant: "error" })
        const next = verb === "done" || verb === "fatto" ? "x" : "~"
        let seen = 0
        let touched = false
        const result = write(sessionID, (lines) =>
          lines.map((line) => {
            if (!STEP_RE.test(line)) return line
            seen += 1
            if (seen !== position) return line
            touched = true
            return line.replace(/\[[ xX~!]\]/, `[${next}]`)
          }),
        )
        if (result.suggested)
          return api.ui.toast.show({ message: suggestedHint(result.suggested), variant: "error" })
        return api.ui.toast.show({
          message: !result.ok
            ? "Piano: nessun piano collegato a questa sessione"
            : touched
              ? `Piano: passo ${position} → ${next === "x" ? "fatto" : "in corso"}`
              : `Piano: passo ${position} inesistente`,
          variant: result.ok && touched ? "success" : "error",
        })
      }
      api.ui.toast.show({ message: "Uso: /plan [use repo | off | done N | start N | add testo]", variant: "error" })
    }

    function Sidebar(props: { sessionID: string }) {
      const directory = () => directoryOf(props.sessionID)
      const inProject = () => planRoot(directory()) !== undefined
      const candidates = createMemo(() => {
        refresh()
        const dir = directory()
        if (!dir || inProject()) return []
        return available(dir)
      })
      const openPanel = () => {
        try {
          api.ui.panel.open("piano")
        } catch {}
      }
      const plan = createMemo(() => {
        refresh()
        return read(props.sessionID)
      })
      const pending = createMemo(() => plan()?.steps.filter((step) => step.status !== "done") ?? [])
      const done = createMemo(() => plan()?.steps.filter((step) => step.status === "done") ?? [])
      const collapsed = createMemo(() => {
        const value = plan()
        if (!value) return []
        const current = value.current
        if (!current) return pending().slice(0, 3)
        const first = pending()[0]
        const ordered =
          first && first.line !== current.line
            ? [current, ...pending().filter((step) => step.line !== current.line)]
            : pending()
        return ordered.slice(0, 3)
      })
      const currentLine = createMemo(() => plan()?.current?.line)
      const glyph = (step: { line: number; status: Status }) =>
        step.line === currentLine() ? "▸" : GLYPH[step.status]
      const row = (step: Step, highlighted = true) => (
        <text fg={highlighted && step.line === currentLine() ? color(api, "active") : color(api, step.status)}>
          {`${glyph(step)} ${clip(plain(step.text), 32)}`}
        </text>
      )
      const rootInfo = createMemo(() => {
        refresh()
        return resolveRootInfo(props.sessionID)
      })
      const header = createMemo(() => {
        const value = plan()
        if (!value) return ""
        const name = clip(plain(value.title ?? basename(value.root)), 20)
        if (rootInfo().source === "suggested") return `${basename(value.root)}  ${value.done}/${value.total}`
        const mark = value.remaining === 0 ? "✓" : expanded() ? "▼" : "▶"
        return `${mark} ${name}  ${value.done}/${value.total}`
      })
      const palette = (group: string, step: string, fallback: string) => {
        const value = api.theme?.hue?.[group]?.[step]
        return typeof value === "string" ? value : fallback
      }
      const badgeBg = () => palette("blue", "200", "#5c9cf5")
      const badgeFg = () => (typeof api.theme?.text?.base === "string" ? api.theme.text.base : "#eeeeee")
      const toggle = () => setExpanded(!expanded())
      const toggleDone = () => setShowDone(!showDone())
      const boxHeight = createMemo(
        () => Math.min(Math.max(pending().length + (showDone() ? done().length : 0) + 1, 1), 16),
      )
      return (
        <Show
          when={plan() && plan()!.total > 0}
          fallback={
            <box flexDirection="row" onMouseDown={openPanel}>
              <text fg={api.theme?.text?.muted}>
                {candidates().length > 0
                  ? `▶ PIANO · /plan per scegliere (${candidates().length})`
                  : "▶ PIANO · nessun piano per questa sessione · /plan use <repo>"}
              </text>
            </box>
          }
        >
          <box flexDirection="column" gap={0}>
            <box flexDirection="row" onMouseDown={toggle}>
              <box backgroundColor={badgeBg()} height={1} flexShrink={0}>
                <text fg={badgeFg()}>
                  <strong>{" PIANO "}</strong>
                </text>
              </box>
              <text fg={api.theme?.text?.muted}>{` ${header()}`}</text>
            </box>
            <Show when={!expanded()}>
              <For each={collapsed()}>{(step) => row(step)}</For>
              <Show when={plan()!.remaining > collapsed().length}>
                <box flexDirection="row" onMouseDown={toggle}>
                  <text fg={api.theme?.text?.muted}>{`  +${plan()!.remaining - collapsed().length} altri · /plan expand`}</text>
                </box>
              </Show>
              <Show when={plan()!.remaining === 0}>
                <text fg={api.theme?.text?.muted}>{"  tutto fatto · /plan add per il prossimo passo"}</text>
              </Show>
            </Show>
            <Show when={expanded()}>
              <scrollbox height={boxHeight()} flexDirection="column">
                <Show when={done().length > 0}>
                  <box flexDirection="row" onMouseDown={toggleDone}>
                    <text fg={color(api, "done")}>
                      {`${showDone() ? "▼" : "▶"} ✓ Fatto (${done().length})`}
                    </text>
                  </box>
                  <Show when={showDone()}>
                    <For each={done()}>{(step) => row(step)}</For>
                  </Show>
                </Show>
                <For each={pending()}>{(step) => row(step)}</For>
              </scrollbox>
            </Show>
          </box>
        </Show>
      )
    }

    function Panel(props: { panel: any }) {
      api.keymap.layer(() => ({
        commands: [
          { id: "piano.panel.close", title: "Chiudi il piano", bind: "escape", run: () => props.panel.close() },
          { id: "piano.panel.fullscreen", title: "Piano a schermo intero", bind: "f", run: () => props.panel.toggleFullscreen() },
        ],
      }))
      const plan = createMemo(() => {
        refresh()
        return read(props.panel.sessionID)
      })
      const others = createMemo(() => {
        const root = plan()?.root ?? directoryOf(props.panel.sessionID)
        return root ? available(root).filter((path) => path !== plan()?.root) : []
      })
      const width = createMemo(() => {
        const value = Number(props.panel.width ?? 0)
        return value > 20 ? value : 60
      })
      return (
        <box flexDirection="column" gap={1} paddingLeft={1} paddingRight={1}>
          <Show
            when={plan()}
            fallback={
              <box flexDirection="column" gap={1}>
                <text fg={api.theme?.text?.base}>Questa sessione non ha un piano.</text>
                <text fg={api.theme?.text?.muted}>
                  {"Si collega al repo in cui stai lavorando: /plan use <repo>. Il file è <repo>/.agents/plan.md."}
                </text>
                <For each={others()}>
                  {(path) => <text fg={api.theme?.text?.muted}>{`· ${basename(path)}  →  /plan use ${basename(path)}`}</text>}
                </For>
              </box>
            }
          >
            <text fg={api.theme?.text?.base}>
              {`Piano · ${plan()!.title ?? basename(plan()!.root)}  ${plan()!.done}/${plan()!.total}  ·  ${plan()!.remaining} da fare`}
            </text>
            <text fg={api.theme?.text?.muted}>{plan()!.root}</text>
            <Show when={resolveRootInfo(props.panel.sessionID).source === "suggested"}>
              <text fg={api.theme?.text?.muted}>
                {`suggerito dalla sessione · /plan use ${plan()!.root} per collegarlo e poterlo modificare`}
              </text>
            </Show>
            <text fg={api.theme?.text?.muted}>{"─".repeat(Math.min(width(), 48))}</text>
            <For each={plan()!.steps}>
              {(step, index) => (
                <text fg={color(api, step.status)}>
                  {`${String(index() + 1).padStart(2)} ${GLYPH[step.status]} ${clip(plain(step.text), Math.min(width(), 90))}`}
                </text>
              )}
            </For>
          </Show>
          <text fg={api.theme?.text?.muted}>
            "/plan done N · /plan start N · /plan add testo · /plan use repo · esc chiude"
          </text>
        </box>
      )
    }

    api.ui.slot({
      append: "sidebar.content",
      render: (input: any) => (
        <ErrorBoundary fallback={(err: any) => <text fg="red">{`PIANO: errore UI — ${String(err)}`}</text>}>
          <Sidebar sessionID={input.sessionID} />
        </ErrorBoundary>
      ),
    })

    api.ui.slot({
      append: "session.panel",
      render: (panel: any) => (
        <Show when={panel.name === "piano"}>
          <Panel panel={panel} />
        </Show>
      ),
    })

    api.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "piano.open",
          title: "Piano: apri il piano del progetto",
          group: "Piano",
          palette: true,
          slash: { name: "plan", aliases: ["piano"], arguments: true },
          run: async (input?: string) => command(input),
        },
      ],
    }))

    return () => clearInterval(timer)
  },
}
