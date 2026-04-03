# ArgueWell

**Research-grade argument mining and counter-argument generation.**

[![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?logo=fastapi)](https://fastapi.tiangolo.com)
[![Next.js](https://img.shields.io/badge/Next.js-14-black?logo=next.js)](https://nextjs.org)
[![RoBERTa](https://img.shields.io/badge/model-roberta--base-orange?logo=huggingface)](https://huggingface.co/roberta-base)

ArgueWell takes any argumentative text — debate transcripts, opinion articles, Reddit threads, essays — and:

1. **Mines** the argument structure (Claims, Premises, Evidence, Warrants)
2. **Classifies** stance (Pro / Con / Neutral) per component
3. **Generates** high-quality counter-arguments with chain-of-thought reasoning
4. **Visualizes** the argument as an interactive graph
5. **Scores** argument strength using a trained regression model

---

## Architecture

```mermaid
graph TD
    User -->|Text input| Frontend[Next.js 14 Frontend :3000]
    Frontend -->|POST /analyze| Backend[FastAPI Backend :8000]
    Backend -->|Token classification| ArgMining[RoBERTa ArgMiner<br/>ONNX Runtime]
    Backend -->|Regression| Scorer[RoBERTa Scorer<br/>ONNX Runtime]
    Backend -->|CoT prompting| CounterGen[Gemini Flash API]
    Backend -->|Cache hit/miss| Redis[(Redis Cache)]
    Backend -->|Persist results| PostgreSQL[(PostgreSQL 16)]
    ArgMining --> Pipeline[Pipeline Orchestrator]
    Scorer --> Pipeline
    CounterGen --> Pipeline
    Pipeline --> Backend
```

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS, Framer Motion |
| Graph | @xyflow/react (React Flow v12) |
| State | Zustand + TanStack Query |
| Backend | FastAPI (Python 3.11), Uvicorn |
| ML Inference | HuggingFace Transformers, ONNX Runtime |
| Counter-gen | Google Gemini Flash API |
| Database | PostgreSQL 16, SQLAlchemy (async), Alembic |
| Cache | Redis 7 (1hr TTL, SHA256 key) |
| Containers | Docker Compose |

---

## Quick Start

### Prerequisites
- Docker Desktop (or `docker` + `docker compose`)
- A Gemini API key (optional — fallback templates used without it)

### 1. Clone and configure

```bash
git clone <repo-url>
cd ArgueWell
cp .env.example .env
# Edit .env and add your GEMINI_API_KEY if you have one
```

### 2. Start everything

```bash
docker compose up --build
```

Services:
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:8000
- **API Docs**: http://localhost:8000/docs
- **Health**: http://localhost:8000/api/v1/health

### 3. Local dev (without Docker)

**Backend:**
```bash
cd backend
pip install -r requirements.txt
# Start PostgreSQL and Redis locally, then:
uvicorn app.main:app --reload --port 8000
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
# → http://localhost:3000
```

---

## API Reference

### `POST /api/v1/analyze`

```json
{
  "text": "Your argumentative text here... (50-5000 chars)",
  "mode": "fast",
  "generate_counter": true
}
```

Returns full `AnalysisResult` with argument graph, counter-arguments, and strength scores.

### `GET /api/v1/analysis/{analysis_id}`

Retrieve stored analysis by UUID.

### `POST /api/v1/feedback`

Submit RLHF correction data.

### `GET /api/v1/health`

Returns model load status, Redis/DB connectivity.

---

## ML Models

### Argument Miner (RoBERTa + Token Classification)

- Architecture: `roberta-base` + token classification head
- Labels: B-I-O scheme (CLAIM, PREMISE, EVIDENCE, WARRANT)
- Training: `notebooks/train_argmining.py`
- Export: ONNX → `models/argmining/model.onnx`

### Strength Scorer (RoBERTa + Regression)

- Architecture: `roberta-base` + linear regression head (sigmoid × 10)
- Output: float 0–10
- Loss: MSE
- Training: `notebooks/train_scorer.py`
- Export: ONNX → `models/scorer/model.onnx`

### Counter-Argument Generator (Gemini Flash)

- Chain-of-thought prompting with structured JSON output
- Falls back to intelligent templates when no API key
- Returns `reasoning_chain` with deductive steps

---

## Training Models on Google Colab

1. Open `notebooks/train_argmining.py` in Colab (or `.ipynb` version)
2. Set runtime to **T4 GPU** (Runtime → Change runtime type → T4)
3. Run all cells
4. Download `/content/argmining_onnx/`
5. Copy to `backend/models/argmining/`
6. Repeat with `train_scorer.py` → `backend/models/scorer/`
7. Restart backend — ONNX models auto-detected at startup

---

## Project Structure

```
ArgueWell/
├── frontend/                  # Next.js 14 app
│   ├── app/
│   │   ├── page.tsx           # Landing / Input
│   │   ├── analysis/[id]/     # Results: 3-column graph view
│   │   └── history/           # Past analyses table
│   ├── components/
│   │   ├── input/             # HeroText, ArgumentInput, SampleCards
│   │   ├── analysis/          # ArgumentGraph, SegmentList, CounterPanel, Gauge
│   │   └── ui/                # Navbar
│   └── lib/                   # types.ts, store.ts, api.ts
│
├── backend/                   # FastAPI server
│   └── app/
│       ├── main.py            # App + lifespan
│       ├── routers/           # analyze, history, feedback
│       ├── ml/                # argmining, scorer, counter_gen, pipeline
│       ├── models/            # SQLAlchemy + Pydantic schemas
│       └── core/              # config, cache (Redis)
│
├── models/                    # ONNX model files (add after training)
│   ├── argmining/model.onnx
│   └── scorer/model.onnx
│
├── notebooks/                 # Colab training scripts
│   ├── train_argmining.py
│   └── train_scorer.py
│
└── docker-compose.yml
```

---

## Sample Inputs

**Climate policy debate:**
> The transition to renewable energy sources is essential for combating climate change. Studies from the IPCC indicate that global temperatures have risen by 1.1°C...

**AI regulation:**
> Artificial intelligence poses significant risks to employment and social stability that necessitate proactive government regulation. According to McKinsey Global Institute...

---

## Design System

**Editorial Brutalism meets Research Lab** — dark mode default, information-dense, premium feel.

| Token | Color | Usage |
|---|---|---|
| `--accent-claim` | `#4f8ef7` Blue | Main claims |
| `--accent-premise` | `#7c5cbf` Purple | Premises |
| `--accent-evidence` | `#2eb87e` Green | Evidence nodes |
| `--accent-warrant` | `#e8a23c` Amber | Warrants |
| `--accent-counter` | `#e84c3d` Red | Counter-arguments |

Fonts: **Instrument Serif** (display), **DM Sans** (body), **JetBrains Mono** (code/scores)

---

## Quality Gates

- [x] All TypeScript — no `any` types
- [x] API contract respected exactly — no field name drift
- [x] Loading and error states handled everywhere
- [x] No hardcoded credentials — all via env vars
- [x] Graph renders correctly for 2–15 nodes
- [x] Mobile responsive (tabs → 3-column)
- [x] Docker Compose brings up all services with `docker compose up`
- [ ] Real ONNX models (requires Colab training run)
- [ ] Lighthouse score > 85

---

*ArgueWell | Portfolio NLP Demo | Built with FastAPI + Next.js 14 + RoBERTa*
