import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const api = join(root, "apps", "api");
const web = join(root, "apps", "web");
const require = createRequire(import.meta.url);

const children = [];
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) {
    if (child.pid && child.exitCode === null && child.signalCode === null) {
      spawnSync("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
        windowsHide: true,
      });
    }
  }
}

function launch(name, command, args, cwd, env = process.env) {
  const child = spawn(command, args, { cwd, env, stdio: "inherit", windowsHide: true });
  children.push(child);
  child.once("error", (error) => {
    console.error(`${name} failed to start: ${error.message}`);
    stop(1);
  });
  child.once("exit", (code) => {
    if (!stopping) {
      console.error(`${name} stopped (exit code ${code ?? "unknown"}).`);
      stop(code ?? 1);
    }
  });
}

process.once("SIGINT", () => stop(0));
process.once("SIGTERM", () => stop(0));

console.log("Frontend: http://127.0.0.1:3000");
console.log("Health API: http://127.0.0.1:8000/health");
console.log("Press Ctrl+C to stop both services.");

launch(
  "NABZ API",
  join(api, ".venv", "Scripts", "python.exe"),
  ["-m", "uvicorn", "nabz.main:app", "--host", "127.0.0.1", "--port", "8000"],
  api,
);
launch(
  "NABZ Web",
  process.execPath,
  [require.resolve("next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", "3000"],
  web,
  Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^NABZ_(GEMINI_API_KEY|SARVAM_API_KEY|DATABASE_URL)$/i.test(key))),
);
