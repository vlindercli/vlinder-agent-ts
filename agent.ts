// Hello Agent — a starter Vlinder agent in TypeScript (Bun).
//
// Demonstrates all bridge helper functions. The main logic uses KV storage
// (to remember the user's name) and inference (for fun facts). The remaining
// helpers are defined so you can see how to call every service.

const BRIDGE_URL =
  process.env.VLINDER_BRIDGE_URL || "http://host.containers.internal:9000";

// ---------------------------------------------------------------------------
// Bridge helpers — one function per SDK operation
// ---------------------------------------------------------------------------

async function bridgeCall(path: string, body: Record<string, unknown>): Promise<string> {
  const resp = await fetch(`${BRIDGE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return resp.text();
}

async function infer(prompt: string, maxTokens = 256): Promise<string> {
  return bridgeCall("/infer", { model: "phi3", prompt, max_tokens: maxTokens });
}

async function embed(text: string): Promise<string> {
  return bridgeCall("/embed", { model: "phi3", text });
}

async function kvGet(path: string): Promise<string> {
  return bridgeCall("/kv/get", { path });
}

async function kvPut(path: string, content: string): Promise<string> {
  const encoded = btoa(content);
  return bridgeCall("/kv/put", { path, content: encoded });
}

async function kvList(prefix: string): Promise<string> {
  return bridgeCall("/kv/list", { path: prefix });
}

async function kvDelete(path: string): Promise<string> {
  return bridgeCall("/kv/delete", { path });
}

async function vectorStore(key: string, vector: number[], metadata: string): Promise<string> {
  return bridgeCall("/vector/store", { key, vector, metadata });
}

async function vectorSearch(vector: number[], limit = 5): Promise<string> {
  return bridgeCall("/vector/search", { vector, limit });
}

async function vectorDelete(key: string): Promise<string> {
  return bridgeCall("/vector/delete", { key });
}

async function delegate(agent: string, input: string): Promise<string> {
  return bridgeCall("/delegate", { agent, input });
}

async function wait(handle: string): Promise<string> {
  return bridgeCall("/wait", { handle });
}

// ---------------------------------------------------------------------------
// Agent logic
// ---------------------------------------------------------------------------

async function handleMessage(userInput: string): Promise<string> {
  const text = userInput.trim().toLowerCase();

  if (text.startsWith("my name is ")) {
    const name = userInput.trim().slice("my name is ".length);
    await kvPut("/user/name", name);
    return `Nice to meet you, ${name}! I'll remember that.`;
  }

  if (["who am i", "who am i?", "what is my name", "what is my name?"].includes(text)) {
    try {
      const name = await kvGet("/user/name");
      return `You're ${name}!`;
    } catch {
      return "I don't know your name yet. Tell me with: my name is <name>";
    }
  }

  if (text === "surprise me" || text === "surprise me!") {
    try {
      return await infer("Tell me a short, surprising fun fact in one sentence.");
    } catch (e: any) {
      return `I tried to think of something fun but hit an error: ${e.message}`;
    }
  }

  try {
    const name = await kvGet("/user/name");
    return `Hello, ${name}! Say 'surprise me' for a fun fact, or tell me something.`;
  } catch {
    return "Hello! Tell me your name with: my name is <name>";
  }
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

    if (req.method !== "POST") {
      return new Response("expected POST", { status: 405 });
    }

    const body = await req.text();
    const response = await handleMessage(body);
    return new Response(response, {
      headers: { "Content-Type": "text/plain" },
    });
  },
});

console.log(`Hello Agent listening on :${server.port}`);
