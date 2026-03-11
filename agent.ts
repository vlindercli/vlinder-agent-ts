// Hello Agent — a starter Vlinder agent in TypeScript (Bun).
//
// Greets users, remembers names across sessions via KV storage,
// and fetches fun facts via LLM inference.

const KV_BASE = "http://sqlite-kv.vlinder.local:3544";
const INFER_BASE = "http://ollama.vlinder.local:3544";
const INFER_MODEL = "phi3";
const NAME_PATH = "/user/name";

// ---------------------------------------------------------------------------
// Platform service clients
// ---------------------------------------------------------------------------

async function kvGet(path: string): Promise<string> {
  const resp = await fetch(`${KV_BASE}/get`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path }),
  });
  return resp.text();
}

async function kvPut(path: string, content: string): Promise<void> {
  await fetch(`${KV_BASE}/put`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path, content }),
  });
}

async function infer(prompt: string, maxTokens = 256): Promise<string> {
  const resp = await fetch(`${INFER_BASE}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: INFER_MODEL,
      messages: [{ role: "user", content: prompt }],
      max_tokens: maxTokens,
    }),
  });
  const result = await resp.json() as any;
  return result.choices[0].message.content;
}

// ---------------------------------------------------------------------------
// Agent logic
// ---------------------------------------------------------------------------

async function invoke(userInput: string): Promise<string> {
  const text = userInput.trim();
  const lower = text.toLowerCase();

  if (!text) {
    return "Hello! Tell me your name with: my name is <name>";
  }

  if (lower.startsWith("my name is ")) {
    const name = text.slice("my name is ".length).trim();
    await kvPut(NAME_PATH, name);
    return `Nice to meet you, ${name}! I'll remember that.`;
  }

  if (["who am i", "who am i?", "what is my name", "what is my name?"].includes(lower)) {
    try {
      const name = (await kvGet(NAME_PATH)).trim().replace(/^"|"$/g, "");
      if (name) return `You're ${name}!`;
    } catch {}
    return "I don't know your name yet. Tell me with: my name is <name>";
  }

  if (lower === "surprise me" || lower === "surprise me!" || lower === "fun fact") {
    try {
      return await infer("Tell me a short, surprising fun fact in one sentence.");
    } catch (e: any) {
      return `I tried to think of something fun but hit an error: ${e.message}`;
    }
  }

  try {
    const name = (await kvGet(NAME_PATH)).trim().replace(/^"|"$/g, "");
    if (name) return `Hello, ${name}! Say 'surprise me' for a fun fact, or tell me something.`;
  } catch {}
  return "Hello! Tell me your name with: my name is <name>";
}

// ---------------------------------------------------------------------------
// HTTP server (Bun built-in)
// ---------------------------------------------------------------------------

const server = Bun.serve({
  port: 8080,
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);

    if (req.method === "GET" && url.pathname === "/health") {
      return new Response("ok");
    }

    if (req.method === "POST" && url.pathname === "/invoke") {
      const body = await req.text();
      const response = await invoke(body);
      return new Response(response, {
        headers: { "Content-Type": "text/plain" },
      });
    }

    return new Response("not found", { status: 404 });
  },
});

console.log(`Hello Agent listening on :${server.port}`);
