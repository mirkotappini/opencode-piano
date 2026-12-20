---
title: Piano: rilasci verificati e helper git riparato
created_at: 2026-12-20 10:11:26 +0000
expires_at: 2027-01-19 10:11:26 +0000
checkpoint_schema: agent-handoff/v1
checkpoint_scope: repo
checkpoint_dir: .agents/checkpoints
created_by: opencode
compatible_agents: codex, claude-code, opencode, generic
branch: main
base_commit: 9734186f7d466fa0adc6b9904d326bdc2f4766da
checkpoint_kind: current
git_state: clean
---

# Piano: rilasci verificati e helper git riparato

## Agent Handoff
- Created by: opencode
- Checkpoint protocol: `agent-handoff/v1`
- Shared checkpoint directory: `.agents/checkpoints/`
- Compatible agents: Codex/OpenAI CLI, Claude Code, opencode, and generic programming agents.
- Resume rule: trust this file over hidden chat memory; verify git state before editing.

## Session Goal
- Sistema il plugin piano dopo l'aggiornamento a OpenCode 2.4.6, rendi precisa l'attribuzione, pubblica su GitHub, ripara l'helper git e sblocca il piano di TapPrivati.

## Current State
- Working tree: `clean`
- Pubblicati su `main`/GitHub: `fddfda5`, `30ad519`, `2cd5c1d`, `27a50f9`, `9734186` (ultimo). Albero pulito salvo questo checkpoint.
- Helper git persistente: `gh` 2.46.0 in `~/.local/bin/gh`, gitconfig su una sola riga; push reali exit 0.
- TapPrivati: `chown -R` fatto dall'utente; creato `/home/mirko/TapPrivati/.agents/plan.md` con la prova NFC da 1,00 €.

## Key Chat Context
- «riprendiamo il progetto piano»; poi «non è molto preciso, forse colpa di aggiornamenti di opencode?»; infine chiusura di cache, helper git, TapPrivati.
- Verifiche TUI solo su Patchouli in sandbox isolata, nessun aggiornamento dell'installazione, nessun provider.
- Nessun piano globale per `$HOME`, nessun prestito tra sessioni.
- «App utili per il fold» vive in `~/supervisore` e mostra il piano giusto: nessuna modifica.
- Sessione nuova e vuota: l'host non crea la colonna laterale; scelta utente di non aggiungere un badge.
- `/plan init` lasciato come nota, non implementato.
- Marcatori restano quattro: un `[~]` rimandato resta giallo finché non torna `[ ]`.
- «Ultimo file toccato» come criterio (sceglieva il repo di una lettura isolata).
- Badge della barra di stato in basso.
- `gh` temporaneo da apt per il push: non serve più.
- «riga esplicita invece di barra muta»; «il repo più toccato invece dell'ultimo».

## Files In Play
- `tui.tsx` (`planRoot`+`rootCache` con `ROOT_TTL_MS`, `toolPaths`, `suggestedRoot`, fallback Sidebar), `README.md`, `.agents/plan.md`, `.agents/checkpoints/current.md`.
- `~/.gitconfig`, `~/.local/bin/gh`; `/home/mirko/TapPrivati/.agents/plan.md`.

## Verification
- Patchouli, OpenCode 2.4.6 sandbox: omonimi, refusi, spazi, parità intra-messaggio nei due ordini, 150 path, padre→figlio in 8 s, regressioni progetto/`use`/`off`; evidenza `/tmp/piano-verify-246*-logs/` su Patchouli; tool part sintetiche.
- Senior review: PASS su ogni giro; `git diff --check` 0; `git credential fill` e due push reali exit 0.

## Next Step
1. Nessun lavoro aperto sul plugin; unica voce nel piano è l'idea `/plan init` (nota).
2. Se si tocca `planRoot` o l'attribuzione, rifare la prova su Patchouli della sessione in `$HOME` e del piano figlio.
3. Su serber `git push` ora funziona da solo; non reintrodurre aggiramenti.

## Resume Recipe
- Run `python3 ~/.agents/skills/repo-resume/scripts/resume_snapshot.py`
- If using Claude Code or opencode, run the same command from this repository root.
- Read the files listed above.

## Git Snapshot

### Working Tree
```text
[clean]
```

### Recent Commits
```text
9734186 checkpoint: stato del piano e helper git
27a50f9 piano: stato del repo dopo il rilascio e l'helper git riparato
2cd5c1d sidebar: la radice trovata scade, così un piano più vicino subentra
30ad519 sidebar: riga sempre visibile e repo scelto per numero di tocchi
fddfda5 fix: collega il piano suggerito con il suo percorso esatto
```
