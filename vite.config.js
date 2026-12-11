import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// Tiny server-side proxy so the LLM API key never reaches the browser.
// Works with any OpenAI-compatible endpoint; defaults to the OpenUI (Thesys) gateway.
function llmProxy(env) {
  // Primary provider + optional fallback (LLM_*_2), used when the primary is rate-limited.
  const providers = ["", "_2"]
    .map((s) => ({
      baseURL: (env["LLM_BASE_URL" + s] || (s ? "" : "https://api.thesys.dev/v1")).replace(/\/$/, ""),
      apiKey: env["LLM_API_KEY" + s] || (s ? "" : env.THESYS_API_KEY || ""),
      model: env["LLM_MODEL" + s] || (s ? "" : "openai/gpt-5"),
      reasoning: env["LLM_REASONING_EFFORT" + s] || "",
    }))
    .filter((p) => p.baseURL && p.apiKey && p.model);

  const handler = async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const { system, prompt } = JSON.parse(body || "{}");
    if (!providers.length) {
      res.statusCode = 500;
      return res.end("Missing LLM_API_KEY (or THESYS_API_KEY) in .env - see .env.example");
    }
    let upstream;
    for (const { baseURL, apiKey, model, reasoning } of providers) {
      upstream = await fetch(`${baseURL}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model,
          stream: true,
          ...(reasoning ? { reasoning_effort: reasoning } : {}),
          messages: [
            { role: "system", content: system },
            { role: "user", content: prompt },
          ],
        }),
      });
      if (upstream.ok || ![429, 413, 503].includes(upstream.status)) break;
    }
    if (!upstream.ok) {
      res.statusCode = upstream.status;
      return res.end(await upstream.text());
    }
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    const decoder = new TextDecoder();
    let buf = "";
    for await (const chunk of upstream.body) {
      buf += decoder.decode(chunk, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop();
      for (const line of lines) {
        const l = line.trim();
        if (!l.startsWith("data:")) continue;
        const data = l.slice(5).trim();
        if (data === "[DONE]") continue;
        try {
          const delta = JSON.parse(data).choices?.[0]?.delta?.content;
          if (delta) res.write(delta);
        } catch {}
      }
    }
    res.end();
  };

  const mount = (server) => {
    server.middlewares.use("/api/generate", (req, res, next) => {
      if (req.method !== "POST") return next();
      handler(req, res).catch((e) => {
        res.statusCode = 500;
        res.end(String(e));
      });
    });
  };
  return { name: "llm-proxy", configureServer: mount, configurePreviewServer: mount };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return { plugins: [react(), llmProxy(env)] };
});
