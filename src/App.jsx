import { useMemo, useRef, useState } from "react";
import { Renderer } from "@openuidev/react-lang";
import { openuiLibrary, openuiPromptOptions } from "@openuidev/react-ui/genui-lib";

const EXAMPLES = [
  "Coffee shop sales: daily revenue bar chart for last week, top 5 drinks table, KPI cards for revenue, orders and average ticket",
  "Fitness tracker: steps per day line chart for 14 days, workout split pie chart, and a form to log today's workout",
  "SaaS metrics: MRR growth area chart for 12 months, churn KPI, plan breakdown table and a short insight callout",
];

const DASHBOARD_RULES = [
  "You are a dashboard builder. Turn the user's description into ONE complete, information-dense dashboard.",
  "Invent realistic sample data when the user does not provide data, and say it is sample data.",
  "Prefer KPI cards on top, then charts, then tables or forms. Use several different chart types when it helps.",
  "Respond ONLY with OpenUI Lang. No markdown fences, no prose outside the UI.",
];

export default function App() {
  const systemPrompt = useMemo(
    () =>
      openuiLibrary.prompt({
        ...openuiPromptOptions,
        additionalRules: [...(openuiPromptOptions.additionalRules || []), ...DASHBOARD_RULES],
      }),
    []
  );
  const [prompt, setPrompt] = useState(EXAMPLES[0]);
  const [response, setResponse] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState("");
  const [showSource, setShowSource] = useState(false);
  const [history, setHistory] = useState([]);
  const abortRef = useRef(null);

  async function generate(text = prompt) {
    if (!text.trim() || streaming) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setResponse("");
    setError("");
    setStreaming(true);
    const t0 = performance.now();
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ system: systemPrompt, prompt: text }),
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(await res.text());
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setResponse(acc);
      }
      setHistory((h) => [{ prompt: text, response: acc, ms: Math.round(performance.now() - t0) }, ...h].slice(0, 8));
    } catch (e) {
      if (e.name !== "AbortError") setError(String(e.message || e));
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div className="app">
      <header>
        <h1>⚡ Prompt-to-Dashboard</h1>
        <p>Describe the dashboard you need. An LLM writes OpenUI Lang, and OpenUI renders it live as real, interactive components.</p>
      </header>

      <section className="composer">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => (e.ctrlKey || e.metaKey) && e.key === "Enter" && generate()}
          rows={3}
          placeholder="e.g. Sales dashboard for my bakery with weekly revenue chart and top products"
        />
        <div className="row">
          <button className="primary" onClick={() => generate()} disabled={streaming}>
            {streaming ? "Generating…" : "Generate dashboard"}
          </button>
          {streaming && <button onClick={() => abortRef.current?.abort()}>Stop</button>}
          <label className="toggle">
            <input type="checkbox" checked={showSource} onChange={(e) => setShowSource(e.target.checked)} /> Show OpenUI Lang
          </label>
        </div>
        <div className="chips">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              className="chip"
              disabled={streaming}
              onClick={() => {
                setPrompt(ex);
                generate(ex);
              }}
            >
              {ex.split(":")[0]}
            </button>
          ))}
        </div>
      </section>

      {error && <div className="error">{error}</div>}

      <main className={showSource ? "split" : ""}>
        <div className="canvas">
          {response ? (
            <Renderer
              response={response}
              library={openuiLibrary}
              isStreaming={streaming}
              onAction={(ev) => {
                const msg = ev?.params?.message || ev?.humanFriendlyMessage;
                if (msg && typeof msg === "string") {
                  setPrompt(msg);
                  generate(msg);
                }
              }}
              onError={(errs) => console.warn("OpenUI parse", errs)}
            />
          ) : (
            <div className="empty">Your dashboard will stream in here.</div>
          )}
        </div>
        {showSource && <pre className="source">{response}</pre>}
      </main>

      {history.length > 0 && (
        <footer>
          <h3>Recent dashboards</h3>
          {history.map((h, i) => (
            <button
              key={i}
              className="hist"
              onClick={() => {
                setPrompt(h.prompt);
                setResponse(h.response);
              }}
            >
              {h.prompt.slice(0, 80)}… <span>{(h.ms / 1000).toFixed(1)}s</span>
            </button>
          ))}
        </footer>
      )}
    </div>
  );
}
