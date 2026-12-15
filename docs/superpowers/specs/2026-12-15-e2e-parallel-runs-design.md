# Playwright runs that can't interfere with each other (design, 15 December 2026)

**Why.** Several Claude sessions work in this folder at once. Every `npm run test:e2e` used port 3100, the build folder
`.next/e2e`, the store `e2e/.data/db.json` and `test-results/`. Overlapping runs broke each other: EADDRINUSE,
ERR_CONNECTION_REFUSED, vanished traces (Playwright empties its output folder before anything else), and admin tests
failing with a 401, because `admin.spec.ts` signs out (raising the session version in the shared store) and a new run's
global setup copies `data/db.json` back over it. `npm run build` also empties `.next`, which deletes a running test
server's build in `.next/e2e` (ENOTEMPTY).

**Goal.** Each run picks its own free port and keeps its own data file, build folder and results. A lone run behaves as
before (port 3100).

**Approaches considered.**

1. Slots claimed with a lock file (chosen): ports 3100–3103; the first one whose lock is free (or held by a process
   that has exited) and whose port nothing is listening on. Build caches are reused per slot, and disk use is bounded.
2. A random free port per run: no locking, but every run starts a cold build folder (slow) and the folders pile up.
3. A queue (one run at a time): never clashes, but a second session waits for minutes.

**Design.**

- `e2e/run.ts`: `e2eRun()` returns this run's `{ port, dbFile, distDir, outputDir }`. The first call in the runner
  claims a port and puts it in `E2E_RUN_PORT`. Playwright's workers inherit the runner's environment, and global setup
  runs in the runner, so both get the same run. The lock (`e2e/.data/<port>.lock`, the runner's pid, created with
  `wx`) is removed when the runner exits. A synchronous probe (`node -e` listening on the port) skips a port held by
  something else, such as an orphaned server. If all four are taken, the run stops with a message saying so.
- Per port: store `e2e/.data/db-<port>.json`, build `.next-e2e/<port>` (outside `.next`, so `npm run build` can't delete
  it), results `test-results/<port>`.
- `next dev` adds its build folder's type paths to the tsconfig it uses. Test servers use `tsconfig.e2e.json`
  (`NEXT_TSCONFIG_PATH` → `typescript.tsconfigPath`), which only extends `tsconfig.json`; Next.js never edits a tsconfig
  that extends another. `tsconfig.json` drops its `.next/e2e` entries, so stale test builds never reach `tsc --noEmit`.
- `.gitignore` and the lint ignores gain `.next-e2e`. Docs (CLAUDE.md, README, `.env.example`) say how runs pick ports.

**Non-goals.** No change to the tests themselves, CI (which runs no e2e), or the normal dev server.
