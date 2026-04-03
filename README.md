<div align="center">
  <br />
  <h1>🔍 ArgueWell</h1>
  <p>
    <b>Research-grade argument mining and counter-argument generation platform.</b>
  </p>
  <br />

  [![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?style=for-the-badge&logo=fastapi)](https://fastapi.tiangolo.com)
  [![Next.js](https://img.shields.io/badge/Next.js-14-black?style=for-the-badge&logo=next.js)](https://nextjs.org)
  [![RoBERTa](https://img.shields.io/badge/Model-RoBERTa_Base-F9AB00?style=for-the-badge&logo=huggingface)](https://huggingface.co/roberta-base)
  [![Docker](https://img.shields.io/badge/Docker-Enabled-2496ED?style=for-the-badge&logo=docker)](https://www.docker.com/)

  <p align="center">
    <a href="#sparkles-features">Features</a> •
    <a href="#gear-architecture">Architecture</a> •
    <a href="#rocket-quick-start">Quick Start</a> •
    <a href="#brain-ml-models">ML Models</a>
  </p>
</div>

---

**ArgueWell** takes any argumentative text — debate transcripts, opinion articles, Reddit threads, essays — and automatically extracts its underlying logical structure to visualize it and generate high-quality counter-arguments.

## :sparkles: Features

- 🏗️ **Argument Mining**: Automatically extracts logical structure (Claims, Premises, Evidence, Warrants).
- ⚖️ **Stance Classification**: Determines if components assert a Pro, Con, or Neutral stance.
- 💡 **Counter-Argument Generation**: Leverages LLMs with chain-of-thought to generate high-quality counter-arguments.
- 🕸️ **Interactive Visualizations**: Renders arguments as interactive nodegraphs using React Flow.
- 📊 **Strength Scoring**: Evaluates argument robustness using a trained regression model.

---

## :gear: Architecture

<div align="center">

```mermaid
graph TD
    User -->|Text input| Frontend[Next.js 14 Frontend :3000]
    Frontend -->|POST /analyze| Backend[FastAPI Backend :8000]
    
    subgraph ML Pipeline
    Backend -->|Token classification| ArgMining[RoBERTa ArgMiner]
    Backend -->|Regression| Scorer[RoBERTa Scorer]
    Backend -->|CoT prompting| CounterGen[Gemini Flash API]
    ArgMining -.-> Pipeline[Pipeline Orchestrator]
    Scorer -.-> Pipeline
    CounterGen -.-> Pipeline
    Pipeline -.-> Backend
    end

    subgraph Infrastructure
    Backend -->|Cache hit/miss| Redis[(Redis Cache)]
    Backend -->|Persist results| PostgreSQL[(PostgreSQL 16)]
    end
```

</div>

## :computer: Tech Stack

| Layer | Technologies Used |
|-------|-------------------|
| **🎨 Frontend** | Next.js 14 (App Router), TypeScript, Tailwind CSS, Framer Motion |
| **🕸️ Graph View**| `@xyflow/react` (React Flow v12) |
| **🧠 State Mgt** | Zustand + TanStack Query |
| **⚙️ Backend** | FastAPI (Python 3.11), Uvicorn |
| **🤖 ML Inference**| HuggingFace Transformers, ONNX Runtime |
| **💭 Counter-gen**| Google Gemini Flash API |
| **🗄️ Database** | PostgreSQL 16, SQLAlchemy (async), Alembic |
| **⚡ Cache** | Redis 7 (1hr TTL, SHA256 key) |
| **🐳 Containers**| Docker, Docker Compose |

---

## :rocket: Quick Start

### Prerequisites
- Docker Desktop (or `docker` + `docker compose`)
- A Gemini API key (optional — fallback templates used without it)

### 1. Clone & Configure

```bash
git clone https://github.com/nibir-ai/arguewell.git
cd arguewell
cp .env.example .env
# Open .env and add your GEMINI_API_KEY if you have one
```

### 2. Start Services

```bash
docker compose up --build
```

**Access points:**
- 🖥️ **Frontend App**: [http://localhost:3000](http://localhost:3000)
- 🔌 **Backend API**: [http://localhost:8000](http://localhost:8000)
- 📚 **API Swagger Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)
- 🏥 **Health Check**: [http://localhost:8000/api/v1/health](http://localhost:8000/api/v1/health)

### 3. Local Development (No Docker)

<details>
<summary><b>Backend Setup</b></summary>

```bash
cd backend
pip install -r requirements.txt
# Ensure PostgreSQL and Redis are running locally. Use sample environment variables.
uvicorn app.main:app --reload --port 8000
```
</details>

<details>
<summary><b>Frontend Setup</b></summary>

```bash
cd frontend
npm install
npm run dev
# → Target http://localhost:3000
```
</details>

---

## :book: API Reference

### `POST /api/v1/analyze`
```json
{
  "text": "The transition to renewable energy sources is essential...",
  "mode": "fast",
  "generate_counter": true
}
```
*Returns an `AnalysisResult` complete with argument graph nodes, edges, generated counter-arguments, and strength scores.*

### `GET /api/v1/analysis/{analysis_id}`
Retrieve a previously completed analysis using its unique UUID.

### `POST /api/v1/feedback`
Submit RLHF (Reinforcement Learning from Human Feedback) correction data.

---

## :brain: ML Models

#### 1. Argument Miner (`RoBERTa` + Token Classification)
- Identifies B-I-O scheme classes: `CLAIM`, `PREMISE`, `EVIDENCE`, `WARRANT`.
- Open **`notebooks/train_argmining.py`** in Google Colab to retrain.
- Deploys smoothly via ONNX Runtime.

#### 2. Strength Scorer (`RoBERTa` + Regression)
- Outputs a normalized score (0–10) projecting logical integrity based on established heuristics.
- Loss function: MSE.

#### 3. Counter-Argument Generation (`Gemini Flash`)
- Implements advanced chain-of-thought (CoT) zero-shot deduction to generate structurally sound rebuttals.
- Safe fallbacks embedded if API keys expire or rate limits are reached.

> **Note on Training**: To fully integrate local ONNX models, run the Jupyter notebooks on a Colab T4 GPU environment, extract the artifacts to `/backend/models/`, and restart the service!

---

## :file_folder: Project Structure

```text
ArgueWell/
├── frontend/                  # Next.js 14 user interface
│   ├── app/                   # App Router pages
│   ├── components/            # UI, Input panels, & Graph widgets
│   └── lib/                   # Zustand store, API wrappers, definitions
├── backend/                   # FastAPI high-performance server
│   └── app/                   
│       ├── routers/           # Endpoint controllers
│       ├── ml/                # Pipeline orchestrator & inference code
│       └── models/            # SQLAlchemy DB & Pydantic schemas
├── models/                    # Staging directory for ONNX ML artifacts
├── notebooks/                 # Source recipes & Colab training scripts
└── docker-compose.yml         # Container orchestration manifest
```

---

## :art: Design System

**Editorial Brutalism meets the Research Lab.** ArgueWell operates in dark mode by default, maintaining high information density alongside a premium feel. 

| Component Concept | Hex Color | Usage Scope |
|-------------------|-----------|-------------|
| **Primary Claim** | <img src="https://placehold.co/15x15/4f8ef7/4f8ef7.png" /> `#4f8ef7` | Central assertions & root nodes |
| **Premise** | <img src="https://placehold.co/15x15/7c5cbf/7c5cbf.png" /> `#7c5cbf` | Foundational reasoning |
| **Evidence** | <img src="https://placehold.co/15x15/2eb87e/2eb87e.png" /> `#2eb87e` | Fact-based data chunks |
| **Warrant** | <img src="https://placehold.co/15x15/e8a23c/e8a23c.png" /> `#e8a23c` | Justifications linking premise to claim |
| **Counter-Arg** | <img src="https://placehold.co/15x15/e84c3d/e84c3d.png" /> `#e84c3d` | Rebuttals & contradictions |

*Typography: **Instrument Serif** (Display), **DM Sans** (Body), **JetBrains Mono** (Code).*

---

## :handshake: License & Contributing

ArgueWell is open source. Pull requests are welcome! If you're contributing major architectural changes, please open an issue first to discuss your proposal.

**Licensed under MIT** • Developed by [@nibir-ai](https://github.com/nibir-ai).

---
<div align="center">
  <i>ArgueWell | Portfolio NLP Demo | Built with FastAPI + Next.js 14 + RoBERTa</i>
</div>
