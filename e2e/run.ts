import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/**
 * The ports a Playwright run can take. Several runs can go at once (for example from parallel sessions in one folder):
 * each takes the first free port and keeps everything it writes apart by that port, so one run can never reset
 * another's store, sign its admin out, use its server or delete its results. A lone run gets 3100.
 */
const PORTS = [3100, 3101, 3102, 3103];
const DATA_DIR = path.join(__dirname, ".data");

export interface E2ERun {
  port: number;
  /** The JSON store the test server uses (HOTEL_DB_FILE), relative to the project. Never data/db.json. */
  dbFile: string;
  /** The test server's build output (NEXT_DIST_DIR). Outside .next, so `npm run build` can't delete it mid-run. */
  distDir: string;
  /** Playwright's results folder. Playwright empties it when a run starts, so each run has its own. */
  outputDir: string;
}

/**
 * This run's port, files and folders. The first call in the runner claims a port; Playwright's workers inherit the
 * runner's environment and global setup runs in the runner, so both read the same port from E2E_RUN_PORT.
 */
export function e2eRun(): E2ERun {
  let port = Number(process.env.E2E_RUN_PORT);
  if (!port) {
    port = claimPort();
    process.env.E2E_RUN_PORT = String(port);
  }
  return {
    port,
    dbFile: `e2e/.data/db-${port}.json`,
    distDir: `.next-e2e/${port}`,
    outputDir: `test-results/${port}`,
  };
}

function claimPort(): number {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  for (const port of PORTS) {
    const lock = path.join(DATA_DIR, `${port}.lock`);
    if (!takeLock(lock)) continue;
    // Something other than a run may hold the port, such as a test server whose runner was killed.
    if (portIsFree(port)) {
      process.once("exit", () => releaseLock(lock));
      return port;
    }
    releaseLock(lock);
  }
  throw new Error(
    `All the e2e test ports (${PORTS.join(", ")}) are in use by other test runs. Wait for one of them to finish.`,
  );
}

/** Creates the lock with this process's id, or takes over one left by a process that has ended. */
function takeLock(lock: string): boolean {
  try {
    fs.writeFileSync(lock, String(process.pid), { flag: "wx" });
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  // An empty file is a lock another run is writing at this moment.
  const owner = Number(fs.readFileSync(lock, "utf8"));
  if (!owner || isRunning(owner)) return false;
  fs.rmSync(lock, { force: true });
  try {
    fs.writeFileSync(lock, String(process.pid), { flag: "wx" });
    return true;
  } catch {
    return false;
  }
}

function releaseLock(lock: string) {
  try {
    if (fs.readFileSync(lock, "utf8") === String(process.pid)) fs.rmSync(lock);
  } catch {
    // Already gone.
  }
}

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

// Playwright loads its config synchronously, so the port is tried from a short-lived child process.
const PROBE = `const s = require("net").createServer();
s.once("error", () => process.exit(1));
s.listen(Number(process.argv[1]), () => s.close(() => process.exit(0)));`;

function portIsFree(port: number): boolean {
  try {
    execFileSync(process.execPath, ["-e", PROBE, String(port)], { stdio: "ignore", timeout: 10_000 });
    return true;
  } catch {
    return false;
  }
}
