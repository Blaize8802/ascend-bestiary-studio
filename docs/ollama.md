# Ollama Direct Connect

Monster Tinder and the ✦ Ollama field buttons talk to a local [Ollama](https://ollama.com)
server by default — nothing leaves your machine, no cloud calls, no API keys. The Tinder
can also use a **web AI provider** (any OpenAI-compatible endpoint) — see
[section 7](#7-web-ai-providers-instead-of-ollama).

## 1. Install and start Ollama

- **macOS:** download the app from <https://ollama.com/download> (it lives in the menu bar), or
  `brew install ollama` then run `ollama serve`.
- **Windows:** download the installer from <https://ollama.com/download> and run it
  (Ollama runs in the tray).
- **Linux:** `curl -fsSL https://ollama.com/install.sh | sh`.

Verify it is up:

```bash
curl http://localhost:11434/api/tags
```

## 2. Pull a model

```bash
ollama pull llama3.1:8b        # solid all-rounder
ollama pull qwen2.5:7b         # strong JSON fidelity on small machines
ollama pull mistral:7b         # fast and creative
```

Pick by machine (see the model table below).

## 3. Connect from the Studio

1. Open the header → **Monster Tinder**.
2. Leave the host at `http://localhost:11434` (change it if Ollama runs on another machine
   or port), pick the model from the dropdown, click **Connect**.
3. The status dot turns green when the model list loads. Use **Ping** to check latency,
   Ollama version, and the model's context length.
4. If the page says *offline* while `curl` works, the browser is blocking the request
   (CORS). Quit the Ollama app and relaunch it with the origin allowed:

   ```bash
   # macOS
   OLLAMA_ORIGINS="*" ollama serve
   # Windows (PowerShell)
   $env:OLLAMA_ORIGINS="*"; ollama serve
   # Linux
   OLLAMA_ORIGINS="*" ollama serve
   ```

## 4. Using the Tinder

- The deck generates drafts in the background while you review — the **in deck** field sets
  how many are kept ready (1–10).
- **Approve** merges the draft (duplicate species open a side-by-side merge menu where you
  pick which fields to keep). **Reject** discards. Records arrive as review cards, not raw
  JSON.
- Creature drafts may carry companion `new_skills` / `new_equipment` records — they queue as
  their own cards and approve into `skills.json` / `equipment.json`.
- Approvals are schema-validated first; violations block the approve and tell you why.

## 5. Field buttons and templates

- Every editable field in the editors (bio, tags, habitat, diet, behavior, combat style,
  skill names, evolution lore, …) has a ✦ **Ollama** button. It fills just that field; on
  failure the button turns into **Retry**.
- The **AI Prompts** modal hosts the full prompt-pack; its templates also run through the
  Tinder template picker.
- **Balance mode** (checkbox in the Tinder): instead of drafting new species, the model
  rebalances an existing monster so its power fits its danger-rank band. Every rank
  (F…SS) has **Low / Mid / High** sub-bands — similar rank means similar power, while
  Tier only tracks evolution progress. The prompt carries the power ladder derived from
  your own data plus a same-band reference monster. With **random target** unchecked it
  balances the currently selected card; checked, it picks a random species each draft.
  Approving opens the usual side-by-side merge so you choose what to keep.
- **Odd one out** (checkbox, exclusive with balance mode): the model gets 10 random cards
  from your roster plus the power ladder, names the one that doesn't fit the system
  (power off its band, incoherent with world rules, near-duplicate), explains why, and
  returns a corrected record. The verdict card has an **Apply fix** button that opens the
  usual side-by-side merge; verdicts are logged and included in **Export session**.
- **Companion-first drafts** — when the model proposes new skills/equipment for a creature,
  those cards arrive **before** the creature card. Reject an ability and the creature draft
  is regenerated without it (the prompt gains a "rejected abilities — do not include"
  section); approve one and the queued creature card is re-synced to match.
- **lite prompt** skips the skills catalogue and blueprints for small-context models.

## 6. Models on a 16GB Mac

| Model | VRAM fit | Notes |
|---|---|---|
| `llama3.1:8b` Q4 | ~5–6 GB | Best default; reliable JSON |
| `qwen2.5:7b` Q4 | ~5 GB | Strongest small-model JSON + instruction following |
| `mistral:7b` Q4 | ~5 GB | Fast, creative prose |
| `gemma2:9b` Q4 | ~6–7 GB | Good lore quality |
| `llama3.1:14b` Q4 | ~9–10 GB | Better lore; slower on M-series base chips |

Avoid 30B+ models on 16GB — swapping kills the tinder flow.

## 7. Web AI providers (instead of Ollama)

The Tinder's **AI provider** select switches between your local Ollama and any
**OpenAI-compatible** web endpoint (`POST /chat/completions`): OpenAI, Mistral, Groq,
OpenRouter, DeepSeek, Together, or a local LM Studio / vLLM server — same review flow,
same templates, same merge-on-approve.

Setup: pick **Web AI (OpenAI-compatible)** in the provider select, enter the **API base
URL** (most providers end in `/v1` — the field's suggestions cover the common ones), paste
your **API key**, click **Connect**. The model list comes from `GET /models`; if a provider
returns none, the connect still succeeds and you can pick a model id from the fetched list.

| Provider | Base URL |
|---|---|
| OpenAI | `https://api.openai.com/v1` |
| OpenRouter | `https://openrouter.ai/api/v1` |
| Mistral | `https://api.mistral.ai/v1` |
| Groq | `https://api.groq.com/openai/v1` |
| DeepSeek | `https://api.deepseek.com/v1` |
| LM Studio (local) | `http://localhost:1234/v1` |

Key handling and privacy:

- The API key lives in your browser's localStorage only. It is **stripped from full-backup
  exports** and preserved (not clobbered) when you restore a backup.
- Requests go **straight from your browser to the provider** — the Studio is a static site
  and has no server, so the key never passes through it. Treat the page like the key's
  custodian: only use it where you trust the deployment.
- Some providers block direct browser (CORS) calls; OpenRouter, Mistral and Groq allow
  them. A CORS error looks like "Cannot reach the Web AI" even though the key is fine —
  test with `curl -H "Authorization: Bearer …" <base>/models`.

Web errors decode as: **HTTP 401** = bad key, **HTTP 404** = wrong base URL, **HTTP 429** =
rate limit. Streaming drafts use the provider's SSE stream; malformed chunks are dropped
and counted in the deck status line, same as Ollama.

## 8. Troubleshooting

| Symptom | Fix |
|---|---|
| `curl` works, Studio says offline | Set `OLLAMA_ORIGINS="*"` (CORS) and restart Ollama |
| "Model did not return a JSON object" | Use the built-in repair path (automatic) or try `qwen2.5:7b` |
| Prompt-exceeded warning | Enable **lite prompt**, or pull a larger-context model |
| Very slow generations | Close other tabs/apps; Q4 quantized 7–8B models are the sweet spot |
