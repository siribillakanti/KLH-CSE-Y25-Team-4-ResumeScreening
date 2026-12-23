# TraceCV — Evidence-based Resume Intelligence

**Academic Project Title:** *Resume Screening using Few-Shot Prompting and Pydantic Validation.*

TraceCV is a local-first **decision-support** web application that evaluates candidate resumes (PDF/DOCX) against supplied job descriptions using **Few-Shot Prompting**, a locally hosted **Ollama (`qwen2.5:3b`)** model with discriminated JSON-Schema constrained decoding, and strict **Pydantic v2** schema validation.

> **Responsible Use Notice:** TraceCV assists human reviewers by surfacing verbatim resume quotations. It is **not** an autonomous hiring, ranking, or rejection system. Requirements lacking supporting text in the resume are labeled **No evidence found** — never assumed to mean the candidate lacks the skill.

---

## Features

- **Document Parsing:** PDF (PyMuPDF primary, `pypdf` fallback) and DOCX (`python-docx` paragraphs and layout tables) with single or multi-file drag-and-drop upload, duplicate-file warnings, per-file validation, individual removal, and live extraction preview.
- **Few-Shot Prompting:** Two compact curated input-output examples (one populated experience with partial match & missing organization; one sparse student resume with no experience section).
- **Discriminated JSON-Schema Constrained Generation:** Sends a simplified, grammar-friendly JSON Schema (`build_ollama_json_schema()`) with closed objects (`additionalProperties: false`), explicit `required` keys, `minLength: 1` on non-empty required strings, and a discriminated `anyOf` forcing non-null `evidence_quote` on `"supported"` requirements and `null` on `"no_evidence"` requirements (with automatic HTTP-400 fallback to `format: "json"`).
- **Strict Pydantic v2 Validation & Controlled Retry:** Enforces required fields, types, enums, string/list bounds, and evidence consistency server-side, with up to 1 controlled retry forwarding field-level validation errors (`loc`, `msg`, `type`).
- **Deterministic Candidate Ranking:** Weighted match formula (`70% Required Coverage + 30% Preferred Coverage`, configurable) computed strictly server-side with zero LLM calls and deterministic tie-breaking (required %, preferred %, verified required evidence count, total verified evidence count, then alphabetical stability).
- **Multi-Resume Processing & Comparison Dashboard:** Live progress view (submitted, completed, processing, remaining, per-file status & error details), partial-failure isolation, safe retry of failed candidates only, ranked comparison table with filters/sorting, live weight adjustment, Recharts bar comparison, and CSV/JSON/Print export.
- **Deterministic Coverage & Quote Audit:** Recomputes required, preferred, and overall coverage percentages server-side (never trusting LLM arithmetic) and verifies whether cited quotes appear verbatim (normalized) in the extracted resume text.
- **Interactive Analytics & History:** Horizontal top-nav SaaS layout with 4 individual Recharts visualizations, searchable/filterable evidence matrix, expandable citations, individual JSON inspector/export, print view, `localStorage` screening history (with two-step clear confirmation), live Methodology Inspector, and System Status diagnostics.
- **Zero Paid APIs:** Runs 100% locally on macOS (Apple Silicon) via Ollama. No OpenAI, Gemini, or Claude keys are required.

---

## Evaluation Pipeline

```text
1. Resume Upload (PDF / DOCX)
        │
        ▼
2. Document Text Extraction (PyMuPDF / pypdf · python-docx)
        │
        ▼
3. Job Requirement Input (Title, Description, Required & Preferred Skills)
        │
        ▼
4. Few-Shot Prompt Construction (2 compact schema-compliant examples + explicit requirement checklist)
        │
        ▼
5. Schema-Constrained Local Generation (Ollama /api/chat · qwen2.5:3b)
   • Sends simplified discriminated JSON Schema (`additionalProperties: false`, `anyOf` on evidence)
   • Excludes the 3 server-computed summary lists from generation to reduce latency
   • Automatic documented HTTP-400 fallback to `format: "json"` if unsupported
   • Sets `keep_alive: "10m"`, `num_ctx: 8192`, `num_predict: 2048`, and bypasses system HTTP proxy for localhost
        │
        ▼
6. Strict Pydantic v2 Validation (full LLMEvaluationPayload rules, types, enums, bounds)
        │
        ▼
7. Controlled Single Retry (up to 25 field-level errors: loc, msg, type)
        │
        ▼
8. Deterministic Coverage Math & Verbatim Quote Verification (server-side)
        │
        ▼
9. Interactive TraceCV Report (4 Recharts visuals, evidence matrix, telemetry & JSON inspector)
```

---

## Project Structure

```text
.
├── src/                        # React 19 + TypeScript + Vite 8 + Tailwind v4 + Recharts
│   ├── components/
│   │   ├── TraceCVLogo.tsx     # Brand mark & typographic wordmark
│   │   ├── TopNav.tsx          # Sticky horizontal single-row navigation & mobile menu
│   │   ├── ScreeningComposer.tsx # Single & multi-resume upload, validation & duplicate warnings
│   │   ├── BatchProgressPanel.tsx # Live multi-candidate progress & failed-only retry
│   │   ├── ComparisonDashboard.tsx # Ranked comparison table, filters, chart & CSV/JSON export
│   │   ├── EvaluationReport.tsx
│   │   ├── EvaluationCharts.tsx # 4 Recharts visualizations
│   │   ├── HistoryView.tsx     # localStorage history with search/filters/sort & confirm clear
│   │   ├── MethodologyView.tsx # Live inspector synced with GET /api/v1/methodology
│   │   └── StatusView.tsx      # FastAPI, Ollama & parser diagnostics
│   ├── services/api.ts         # REST client communicating strictly with FastAPI
│   ├── utils/validation.ts     # Pure helpers for validation, charts & history
│   ├── types/screening.ts      # TypeScript contracts mirroring Pydantic models
│   └── data/sampleData.ts      # Clearly labeled fictional preview data only
├── tests/frontend/
│   └── validation.test.ts      # node:test suite for pure frontend helpers
├── backend/                    # Modular Python 3.11+ FastAPI backend
│   ├── app/
│   │   ├── config.py           # Env-driven settings (resolves backend/.env regardless of cwd)
│   │   ├── resume_parser.py    # PDF (PyMuPDF/pypdf) & DOCX parsing + parser detection
│   │   ├── prompts.py          # Concise rules, 2 Few-Shot examples & requirement checklist
│   │   ├── ollama_client.py    # Async httpx client, proxy-safe localhost, timing metadata
│   │   ├── schemas.py          # Strict Pydantic v2 models, Ollama schema & quote verifier
│   │   ├── ranking.py          # Deterministic weighted ranking & tie-breaking engine
│   │   ├── evaluator.py        # Pipeline orchestration, 1-retry feedback & coverage math
│   │   └── main.py             # FastAPI REST endpoints
│   ├── tests/                  # pytest suite (parser, prompts, schemas, client, API)
│   ├── pytest.ini              # Configures pythonpath and asyncio fixture loop scope
│   ├── requirements.txt
│   └── .env.example
├── samples/                    # Fictional sample inputs & PDF/DOCX generator
├── vite.config.ts
├── tsconfig.json
├── package.json
└── .env.example                # Frontend environment example (VITE_API_BASE_URL)
```

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Recharts, Lucide React
- **Backend:** Python 3.11+, FastAPI, Pydantic v2, Uvicorn, `httpx`
- **AI / LLM:** Ollama (local), `qwen2.5:3b`, Few-Shot Prompting, JSON-Schema constrained decoding
- **Document Parsing:** PyMuPDF (`fitz`), `pypdf`, `python-docx`

---

## Prerequisites (macOS / Apple Silicon)

- **Node.js** 20+ (tested on v26) and npm
- **Python** 3.11+ (`python3.11` — note macOS default `python3` may be 3.9)
- **Ollama** installed locally ([ollama.com](https://ollama.com))

---

## Local Setup & Execution (macOS Terminal)

Preferred ports:
- Frontend: `3000`
- Backend: `8000`
- Ollama: `11434`

### 1. Check Ollama & Pull `qwen2.5:3b`

```bash
ollama serve
```

In another terminal (or if the Ollama desktop app is already running):

```bash
ollama pull qwen2.5:3b
ollama list
ollama ps
```

### 2. Backend Environment & FastAPI (`http://localhost:8000`)

```bash
cd backend
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp -n .env.example .env
uvicorn app.main:app --reload --port 8000
```

Interactive OpenAPI docs: `http://localhost:8000/docs`.

Key `backend/.env` options:

| Variable | Default | Purpose |
| --- | --- | --- |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Local Ollama server URL |
| `OLLAMA_MODEL` | `qwen2.5:3b` | Local Ollama model tag |
| `OLLAMA_STRUCTURED_OUTPUT` | `true` | Send discriminated JSON Schema in `format` (`false` forces plain JSON mode) |
| `OLLAMA_TIMEOUT_SECONDS` | `180` | Per-request timeout for Ollama `/api/chat` |
| `OLLAMA_KEEP_ALIVE` | `15m` | Keeps model warm in memory across multi-resume batches |
| `MAX_VALIDATION_RETRIES` | `1` | Controlled validation retry count (clamped `0..1`) |
| `MAX_UPLOAD_SIZE_MB` | `10` | Maximum resume upload size per file |
| `MAX_BATCH_RESUMES` | `10` | Maximum resumes allowed in one batch submission |
| `BATCH_CONCURRENCY` | `1` | Bounded concurrent Ollama calls (benchmarked on Apple M4; default `1`) |
| `RANKING_REQUIRED_WEIGHT` | `0.70` | Default weight for required skill coverage in ranking |
| `RANKING_PREFERRED_WEIGHT` | `0.30` | Default weight for preferred skill coverage in ranking |
| `CORS_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173` | Allowed frontend origins |

### 3. Generate Sample PDF & DOCX Resumes (Optional)

With `backend/.venv` active from the repository root:

```bash
python samples/generate_sample_files.py
```

### 4. Frontend Dependencies & Vite (`http://localhost:3000`)

In a separate terminal from the repository root:

```bash
npm install
cp -n .env.example .env
npm run dev
```

Confirm `VITE_API_BASE_URL="http://localhost:8000"` in `.env`, then open `http://localhost:3000`.

### 5. Stopping the Application

- Stop **Frontend** and **Backend** with `Ctrl+C` in their respective terminals.
- If Ollama was launched via `ollama serve`, press `Ctrl+C` (or quit the Ollama menu bar app).
- To verify no lingering listeners remain on ports 3000/8000/11434:
  ```bash
  lsof -i :3000 -i :8000 -i :11434
  ```

---

## REST API Endpoints

| Method | Endpoint | Purpose |
| ------ | -------- | ------- |
| `GET` | `/api/v1/health` | Health check, versions, structured-output flag, timeout, upload/retry config, and detected `document_parsers` (`pymupdf`, `pypdf`, `python_docx`) |
| `GET` | `/api/v1/ollama/status` | Live Ollama reachability and configured model availability |
| `GET` | `/api/v1/methodology` | Live system instructions, Few-Shot examples, full Pydantic JSON Schema, and simplified Ollama generation schema |
| `POST` | `/api/v1/extract` | Extract and preview text from an uploaded PDF/DOCX |
| `POST` | `/api/v1/screen` | Single-resume pipeline returning validated evaluation, deterministic coverage, timing metadata, and verbatim quote audit |
| `POST` | `/api/v1/screen/batch` | Multi-resume pipeline with bounded concurrency, duplicate warnings, partial-failure isolation, and deterministic ranking |
| `POST` | `/api/v1/rank` | Pure deterministic candidate ranking endpoint (zero LLM calls) with configurable weights |

---

## Running Tests

### Backend Tests

```bash
cd backend
source .venv/bin/activate
pytest -v
```

### Frontend Type Check, Tests & Production Build

```bash
npm run lint
npm test
npm run build
```

---

## Troubleshooting

- **Backend disconnected:** Confirm `uvicorn app.main:app --reload --port 8000` is running inside `backend/` with `.venv` activated and `VITE_API_BASE_URL="http://localhost:8000"` is set in root `.env`.
- **Ollama disconnected or `HTTP 403` proxy error:** Confirm `ollama serve` (or the Ollama app) is running on `localhost:11434`. TraceCV automatically disables environment proxy variables (`trust_env=False`) for loopback Ollama URLs.
- **Model missing:** Run `ollama pull qwen2.5:3b` and confirm it appears in `ollama list`.
- **Slow local inference / timeout:** Check `ollama ps` to verify `qwen2.5:3b` is loaded on GPU (`100% GPU` on Apple Silicon). Close heavy background apps or increase `OLLAMA_TIMEOUT_SECONDS` in `backend/.env`.
- **`python3` is 3.9 on macOS:** Explicitly create the venv with `python3.11 -m venv .venv`.
- **Port already in use:** Inspect with `lsof -i :8000` or `lsof -i :3000` and terminate the stale process before restarting.
- **PDF yields empty text:** Scanned image-only PDFs contain no selectable text; export a text-based PDF or DOCX.

---

## Privacy & Academic Methodology Notes

- **No PII Logging:** Backend logs record only field locations, error types, status codes, token counts, timings, and verbatim-match counts — never full resumes, prompts, or raw model responses.
- **Few-Shot Prompting ≠ Fine-Tuning:** No model weights are modified. Two structured input-output examples are placed inside the prompt context to teach output format, verbatim quoting, and empty-experience handling.
- **Structural Validation ≠ Factual Verification:** Pydantic v2 confirms types, required keys, enums, and bounds. It does **not** independently prove whether claims in a resume are factually true.
- **Browser Storage:** Screening history persists locally in `localStorage` under `tracecv_screening_history_v1`. No candidate resumes are uploaded to external services.
- **Requirement Coverage Formula:**
  $$\text{Requirement Coverage} = \left(\frac{\text{Requirements supported by resume evidence}}{\text{Total evaluated requirements}}\right) \times 100$$
- **Deterministic Candidate Ranking Formula (default weights, configurable):**
  $$\text{Overall Evidence Match} = (0.70 \times \text{Required Coverage \%}) + (0.30 \times \text{Preferred Coverage \%})$$
  Tie-breaking order: (1) higher required coverage %, (2) higher preferred coverage %, (3) higher verbatim-verified required evidence count, (4) higher total verified evidence count, (5) alphabetical candidate name, filename, and evaluation ID. Rankings never use an LLM to select a winner and never consider personal or demographic attributes.
