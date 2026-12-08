---
title: Piano: attribuzione, TTL radice, helper git
created_at: 2026-12-08 23:00:41 +0000
expires_at: 2027-01-07 23:00:41 +0000
checkpoint_schema: agent-handoff/v1
checkpoint_scope: repo
checkpoint_dir: .agents/checkpoints
created_by: opencode
compatible_agents: codex, claude-code, opencode, generic
branch: main
base_commit: 27a50f91e11535127570d71a6c7c7a555ceeb2d6
checkpoint_kind: current
git_state: dirty
---

# Piano: attribuzione, TTL radice, helper git

## Agent Handoff
- Created by: opencode
- Checkpoint protocol: `agent-handoff/v1`
- Shared checkpoint directory: `.agents/checkpoints/`
- Compatible agents: Codex/OpenAI CLI, Claude Code, opencode, and generic programming agents.
- Resume rule: trust this file over hidden chat memory; verify git state before editing.

## Session Goal
- Riprendere `piano`, verificarne il rilascio e correggere attribuzione, sidebar e cache; poi pubblicare.

## Current State
- Working tree: `dirty`
- Pubblicati 3 commit: `fddfda5` (link assoluto), `30ad519` (voto sui tocchi + sidebar sempre visibile), `2cd5c1d` (TTL 10 s della radice), piu' `27a50f9` con il piano.
- Helper git riparato: `gh` in `~/.local/bin/gh`, gitconfig su una sola riga; push reale riuscito.

## Key Chat Context
- «riprendiamo il progetto piano», poi «non e' molto preciso, forse colpa di aggiornamenti di opencode?».
- Verifiche TUI solo su Patchouli, sandbox isolata, nessun aggiornamento dell'installazione, nessun provider.
- Mai un piano globale per `$HOME`: nessun prestito tra sessioni.
- Il caso «App utili per il fold» non era un errore: la sessione aveva lavorato solo in `~/supervisore`.
- Sessione nuova e vuota: l'host non crea la colonna laterale, quindi niente PIANO; scelta utente di non aggiungere un badge in basso.
- Ripristinare «ultimo file toccato»: sceglieva il repo di una lettura isolata.
- Aggirare il push con `gh` temporaneo: non serve più, l'helper e' persistente.
- «riga esplicita invece di barra muta»; «il repo più toccato invece dell'ultimo».

## Files In Play
- `tui.tsx` (`planRoot`, `rootCache`, `toolPaths`, `suggestedRoot`, fallback Sidebar), `README.md`, `.agents/plan.md`, `.agents/checkpoints/current.md`.

## Verification
- Patchouli, OpenCode 2.4.6 in sandbox: omonimi, refusi, spazi, parita' intra-messaggio nei due ordini, 150 path, padre→figlio in 8 s, regressioni progetto/`use`/`off`. Evidenza `/tmp/piano-verify-246*-logs/` su Patchouli; tool part sintetiche, nessun turno modello.
- Senior review: PASS sull'ultimo giro; `git diff --check` 0; `git credential fill` restituisce credenziali e push reale exit 0.

## Next Step
1. Solo lavoro nuovo: valutare `/plan init` (creare `plan.md` dal `## Next Step` del checkpoint).
2. Se si tocca `planRoot` o l'attribuzione, rifare la prova su Patchouli della sessione in `$HOME` e del piano figlio.

## Resume Recipe
- Run `python3 ~/.agents/skills/repo-resume/scripts/resume_snapshot.py`
- If using Claude Code or opencode, run the same command from this repository root.
- Read the files listed above.

## Git Snapshot

### Working Tree
```text
M .agents/checkpoints/current.md
```

### Recent Commits
```text
27a50f9 piano: stato del repo dopo il rilascio e l'helper git riparato
2cd5c1d sidebar: la radice trovata scade, così un piano più vicino subentra
30ad519 sidebar: riga sempre visibile e repo scelto per numero di tocchi
fddfda5 fix: collega il piano suggerito con il suo percorso esatto
e85987e piano: piani corretti per sessioni 2.4.1, proposta in sola lettura, badge PIANO
```
