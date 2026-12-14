import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { parseCodexLimits } from "./openai.js";

// Herdr exec provides no stdin pipe. This helper connects the official CLI's
// documented JSONL transport using only Node's built-in modules.
function query(command) {
  return new Promise(resolve => {
    if (!/(^|[\\/])codex(?:\.exe)?$/i.test(command)) {
      resolve({ error: "codexUnavailable" });
      return;
    }
    const child = spawn(command, ["app-server", "--listen", "stdio://"], {
      stdio: ["pipe", "pipe", "ignore"],
      windowsHide: true,
    });
    const lines = createInterface({ input: child.stdout });
    let done = false;
    let expected = 1;
    let bytes = 0;
    let deadline = setTimeout(() => {
      finish({ error: "codexUnavailable" });
      child.kill();
    }, 12_000);

    function finish(result) {
      if (done) return;
      done = true;
      clearTimeout(deadline);
      lines.close();
      child.stdin.end();
      deadline = setTimeout(() => child.kill(), 750);
      deadline.unref();
      resolve(result);
    }

    const send = request => child.stdin.write(`${JSON.stringify(request)}\n`);
    child.on("error", () => finish({ error: "codexUnavailable" }));
    child.stdin.on("error", () => finish({ error: "codexUnavailable" }));
    child.on("close", () => {
      finish({ error: "codexUnavailable" });
      clearTimeout(deadline);
    });
    child.stdout.on("data", chunk => {
      bytes += chunk.length;
      if (bytes > 1024 * 1024) finish({ error: "noData" });
    });
    lines.on("line", line => {
      if (done) return;
      let msg;
      try { msg = JSON.parse(line); } catch { return; }
      if (msg?.method || msg?.id !== expected) return;
      if (msg.error) {
        // Never forward the raw error or any account metadata to Herdr.
        const text = typeof msg.error.message === "string" ? msg.error.message : "";
        const error = /(?:\b401\b|unauthorized|not logged in|requires (?:a )?chatgpt|sign in|\bcodex login\b)/i.test(text)
          ? "session" : /(?:\b429\b|too many requests)/i.test(text) ? "limited" : "unavailable";
        finish({ error });
      } else if (expected === 1 && msg.result) {
        expected = 2;
        send({ method: "initialized", params: {} });
        send({ id: 2, method: "account/rateLimits/read" });
      } else {
        const rows = parseCodexLimits(msg.result);
        finish(rows.length ? { rows } : { error: "noData" });
      }
    });

    send({ id: 1, method: "initialize", params: {
      clientInfo: { name: "herdr-ai-quotas", title: "Herdr AI Quotas", version: "0.2.0" },
    } });
  });
}

try {
  const result = await query(process.argv[2] ?? "codex");
  process.stdout.write(`${JSON.stringify(result)}\n`);
} catch {
  process.stdout.write('{"error":"codexUnavailable"}\n');
}
