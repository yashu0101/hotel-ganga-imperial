import fs from "node:fs";
import path from "node:path";
import { e2eRun } from "./run";

// Each run starts from the committed content: copy data/db.json to this run's throwaway store.
export default function globalSetup() {
  const root = path.resolve(__dirname, "..");
  const target = path.join(root, e2eRun().dbFile);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(root, "data", "db.json"), target);
}
