import fs from "node:fs";
import ts from "typescript";

// Silent logger used unless a test passes its own "@/lib/log" mock.
export const silentLog = { logError: () => {}, logWarning: () => {} };
export function load(file, mocks = {}, runtime = {}) {
  mocks = { "@/lib/log": silentLog, ...mocks };
  const source = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const compiledModule = { exports: {} };
  new Function("require", "module", "exports", "process", "fetch", source)(
    id => {
      if (!(id in mocks)) throw Error("Unexpected dependency: " + id);
      return mocks[id];
    },
    compiledModule,
    compiledModule.exports,
    runtime.process || process,
    runtime.fetch || fetch,
  );
  return compiledModule.exports;
}
