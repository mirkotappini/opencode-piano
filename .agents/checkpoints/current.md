---
title: piano: fix 2.4.1 + piani automatici in sola lettura
created_at: 2026-11-25 00:20:00 +0000
expires_at: 2026-12-25 00:20:00 +0000
checkpoint_schema: agent-handoff/v1
checkpoint_scope: repo
checkpoint_dir: .agents/checkpoints
created_by: opencode
compatible_agents: codex, claude-code, opencode, generic
branch: master
checkpoint_kind: current
git_state: dirty
---

# piano: fix 2.4.1 + piani automatici in sola lettura

## Agent Handoff
- Created by: opencode
- Resume rule: trust this file over hidden chat memory; verify git state before editing (`git diff` in this repo).

## Session Goal
- Riparare `piano` (plugin TUI del piano) dopo l'aggiornamento OpenCode 2.3.2 → 2.4.1, e rendere il piano riconosciuto automaticamente anche per le sessioni aperte in `$HOME`.

## Current State
- Fatto: badge `PIANO` (blue[200] del tema) e `SERVER` (accent[200]) a una riga, entrambi cliccabili.
- Fatto: risoluzione del piano secondo la review senior — link esplicito → progetto della sessione → **proposta automatica in sola lettura**.
- Fatto: `planRoot()` corretto (`realpath`, stop prima di `$HOME` e `/`): non mostra più `~/.agents/plan.md` a tutte le sessioni.
- Fatto: proposta automatica da `api.data.session.message.list(sessionID)` (input dei tool: filePath/path/directory/cwd/pattern/command), cache 10 s, primo repo **con** piano.
- Fatto: scritture consentite solo con `/plan use` (un piano suggerito rifiuta `/plan done` con un toast che spiega il comando).
- Fatto: riga-guida `▶ PIANO · /plan per scegliere (N)` quando non c'è né piano né proposta.
- Non committato: `tui.tsx` e `.agents/`.

## Key Chat Context
- Bug iniziale: tutte le sessioni avevano `location.directory = /home/mirko` e `~/.agents/plan.md` esiste → stesso piano ovunque, "fermo".
- Trappole già pagate: `api.data.session.messages` non esiste (ora: `message.list`); `bg` non esiste sui `<text>`; `backgroundColor` sul `<text>` viene ignorato (serve una `<box>`); `api.theme.background` è un **gruppo**, non un colore (crash `e.length`); `api.theme.current` non esiste (token: `hue.*`, `text.*`).
- Review senior (2026-11-24): vietato derivare la scrittura dalla cronologia; le tre P1 sono state corrette eliminando la derivazione come autorità.

## Files In Play
- `tui.tsx` — badge, `planRoot`, `resolveRootInfo`, `suggestedRoot`, `toolPaths`, `messageList`, guardia su `write()`.
- `.agents/checkpoints/current.md` — questo file.
- `~/assistente-vocale/.agents/plan.md` — creato in questa sessione (3 passi dal checkpoint).

## Verification
- `esbuild` compila (usato come type/syntax check).
- Verifica statica: tutte le funzioni di risoluzione definite e usate (`planPath`, `planRoot`, `available`, `readPlanAt`).
- Test manuale dell'utente: piano visibile, badge a una riga, colori corretti; sessione "Voice assistant brief" mostra `assistente-vocale 0/3`.
- NON verificato: worktree/submodule; sessioni con migliaia di messaggi (costo di `toolPaths`); `/plan use` da pannello.

## Next Step
1. Committare `tui.tsx` (+ `.agents/plan.md` del repo, se si vuole) con messaggio `fix: piano per sessioni 2.4.1 + proposta in sola lettura`.
2. Se il caso "checkpoint senza plan.md" si ripete, implementare `/plan init` (crea `plan.md` da `## Next Step` dell'ultimo checkpoint).

## Resume Recipe
- `python3 ~/.agents/skills/repo-resume/scripts/resume_snapshot.py`
- Leggere `tui.tsx` (funzioni `planRoot`, `resolveRootInfo`, `suggestedRoot`).
