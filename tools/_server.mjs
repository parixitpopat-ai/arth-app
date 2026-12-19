// tools/_server.mjs — for browser checks that expect a dev server on a fixed port: use the one already running, or start one and stop it when the check ends.
import { spawn } from "node:child_process";
export async function ensureServer(port) {
  const url = `http://localhost:${port}/`;
  const up = async () => { try { return (await fetch(url)).ok; } catch { return false; } };
  if (await up()) return;
  const child = spawn("node", ["node_modules/vite/bin/vite.js", "--port", String(port), "--strictPort"], { stdio: "ignore", detached: true });
  const stop = () => { try { process.kill(-child.pid); } catch { /* already gone */ } };
  process.on("exit", stop); process.on("SIGINT", () => { stop(); process.exit(130); });
  for (let i = 0; i < 80; i++) { if (await up()) return; await new Promise(r => setTimeout(r, 300)); }
  stop(); throw new Error(`no dev server on ${url}`);
}
