import { spawn } from "node:child_process";
import { realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const resolved = realpathSync(path.resolve(here, ".."));
// Vitest 5 loads two runners on Windows when the drive-letter casing differs.
const project = resolved.replace(/^([a-zA-Z]):/, (_, letter) => `${letter.toUpperCase()}:`);
const vitest = path.join(project, "node_modules", "vitest", "vitest.mjs");

const child = spawn(process.execPath, [vitest, ...process.argv.slice(2)], {
  cwd: project,
  stdio: "inherit",
  env: process.env,
});

child.on("exit", (code) => {
  process.exit(code ?? 1);
});
