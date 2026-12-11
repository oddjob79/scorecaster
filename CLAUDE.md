# Working in this repository

These rules apply to this repository only. They add to the global `~/.claude/CLAUDE.md`, and override it where they differ.

## Checks Claude runs without asking

Claude runs these itself after writing code, fixes what fails, and reports the results:

- `pytest`, from the repo root, in the `scorecaster` pyenv environment;
- `npm run check` and `npm test`, in `web/`;
- `npx prettier --write` on files Claude wrote or changed;
- read-only `GET` requests (`curl`) against a local uvicorn. Claude may start uvicorn in the background on its lane's port for these, and stops it afterwards.

Proof items that need a browser stay with the user: visuals, hover text, the Network tab, phone width.

## Plans

- **Claude plans a whole phase's chunks in one pass,** with a single round of questions, and the user approves the set.
- **Claude then builds the approved chunks in order.** After each one it runs the checks above, writes the chunk's Outcome section, and moves on to the next.
- **Claude stops and asks only** when a check fails without an obvious fix, or a decision comes up that the plan doesn't cover.

## Parallel lanes

Each lane is one Claude session on its own git worktree and branch. The user names every branch and does every commit and merge.

- **Stats-app lane:** the main checkout. It owns:
  - `web/`, `scorecaster/api/` and `docker/`;
  - `scorecaster/db/app_copy.py` and `scripts/build_app_db.py`, `export_openapi.py`;
  - `tests/test_api.py` and `tests/test_app_db.py`;
  - `.project/stats-app/`.
- **Modelling lane:** a worktree at `../scorecaster-<branch>`. It owns the rest of `scorecaster/`, `scripts/` and `tests/`, and `.project/0N-*` (the model phases).
- **Shared code:** the stats app's API imports from `scorecaster/features/`:
  - `LeagueTable` and `TableRow` (`table.py`);
  - `TeamHistory` and `TeamMatchRecord` (`history.py`);
  - `match_stats` and `safe_div` (`state.py`);
  - `run_length` and `unbeaten` (`calculators.py`).

  The modelling lane keeps those names and signatures. A change to one of them is a decision for the user, and is noted in that lane's chunk plan.
- **Data:** `data/` is git-ignored, so a worktree has none.
  - The worktree's own `.env` sets `SCORECASTER_DB_PATH` to the main checkout's `data/scorecaster.db`, so both lanes use one database.
  - Only the modelling lane writes `scorecaster.db`. The stats app reads `app.db`, built from it.
  - Don't run `build_app_db.py` while the modelling lane is writing to the database.
- **Merging:** each lane's branch is merged by the user. Shared files under `scorecaster/` are where conflicts would appear.
