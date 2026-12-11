# ⚡ Prompt-to-Dashboard

**Describe a dashboard in plain words and get a live, interactive one rendered with OpenUI in seconds.**

Built for **Burn The Chat: OpenUI Buildathon**, track **Application**.

![screenshot](docs/screenshot.png)

Demo video (about 1 minute): [docs/demo.mp4](docs/demo.mp4)

## What it does

1. You type what you need, for example *"Coffee shop sales: daily revenue bar chart, top 5 drinks table, KPI cards"*.
2. An LLM answers in **OpenUI Lang**. The system prompt is generated from OpenUI's own component library (`openuiLibrary.prompt(...)`).
3. `@openuidev/react-lang`'s `<Renderer>` streams that output into real components from `@openuidev/react-ui`: KPI cards, bar/line/area/pie charts, tables, forms and callouts.
4. Toggle **Show OpenUI Lang** to see the exact program the model wrote, next to the rendered UI.
5. One-click example prompts, a history of recent dashboards, and Ctrl+Enter to generate.

No chat bubbles and no markdown walls: the answer *is* the dashboard.

## Run it locally

Requirements: Node 20+.

```bash
git clone https://github.com/tranngochung08/prompt-to-dashboard
cd prompt-to-dashboard
npm install
cp .env.example .env    # then put your key in .env
npm run dev             # open http://localhost:5173
```

`.env` settings. Any OpenAI-compatible endpoint works:

| Variable | Default | Notes |
| --- | --- | --- |
| `LLM_BASE_URL` | `https://api.thesys.dev/v1` | OpenUI (Thesys) gateway |
| `LLM_API_KEY` | (none) | Your OpenUI API key (`THESYS_API_KEY` also works) |
| `LLM_MODEL` | `openai/gpt-5` | Any model your endpoint serves |
| `LLM_REASONING_EFFORT` | (unset) | Optional: `none`, `low`, `medium` |
| `LLM_BASE_URL_2`, `LLM_API_KEY_2`, `LLM_MODEL_2`, `LLM_REASONING_EFFORT_2` | (unset) | Optional fallback provider, used when the first one returns 429/413/503 |

The key stays on the server: a small Vite middleware (`vite.config.js`) proxies `/api/generate` to the LLM and streams only the text deltas to the browser.

The demo video was recorded with `gpt-oss-120b` on a free-tier OpenAI-compatible endpoint. Free-tier rate-limit cooldowns between generations were cut out of the video; each generation itself took about 2 seconds.

## Stack

- React 19 + Vite
- [`@openuidev/react-lang`](https://www.npmjs.com/package/@openuidev/react-lang): parser and streaming renderer
- [`@openuidev/react-ui`](https://www.npmjs.com/package/@openuidev/react-ui): component library (`openuiLibrary`, `openuiPromptOptions`) and styles

## Files

- `src/App.jsx`: prompt box, streaming fetch, `<Renderer>`, source view and history
- `vite.config.js`: LLM proxy with an optional fallback provider
- `.env.example`: configuration template (never commit `.env`)

## License

MIT
