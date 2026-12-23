# Resume Screening using Few-Shot Prompting and Pydantic Validation

**An AI-powered, evidence-based resume screening and candidate comparison system.**

TraceCV is an academic project that explores how Large Language Models (LLMs), Few-Shot Prompting, structured output generation, and Pydantic validation can be combined to support resume evaluation against job requirements.

The project focuses on making resume screening more structured, explainable, and consistent by extracting relevant information from resumes and presenting supporting evidence for each evaluated requirement.

> **Project:** Resume Screening using Few-Shot Prompting and Pydantic Validation  
> **Application:** TraceCV — Evidence-based Resume Intelligence  
> **Repository:** KLH-CSE-Y25-Team-4-ResumeScreening

---

## Overview

Traditional resume screening can involve manually reviewing large numbers of resumes and comparing candidate qualifications against job descriptions. This process can be time-consuming and inconsistent.

This project addresses that challenge through an AI-assisted application that:

- Extracts text from PDF and DOCX resumes.
- Evaluates resume content against required and preferred job skills.
- Uses Few-Shot Prompting to guide structured LLM responses.
- Validates generated responses using Pydantic v2.
- Identifies supporting resume quotations for evaluated requirements.
- Calculates requirement coverage using deterministic backend logic.
- Compares multiple candidates using a configurable weighted ranking mechanism.
- Presents results through an interactive dashboard.

The system is designed as a **human decision-support tool**, not an autonomous hiring or rejection system.

---

## Key Objectives

1. Develop a resume screening application using Few-Shot Prompting.
2. Improve the consistency of LLM-generated outputs through structured validation.
3. Extract relevant information from PDF and DOCX documents.
4. Evaluate candidates against explicitly defined job requirements.
5. Provide evidence-backed results using verbatim resume quotations.
6. Implement deterministic candidate comparison without relying on an LLM to decide rankings.
7. Build an interactive interface for reviewing, comparing, and exporting evaluation results.

---

## How It Works

The application follows a structured evaluation pipeline:

1. **Resume Upload** — Users upload one or multiple resumes in PDF or DOCX format.
2. **Text Extraction** — The backend extracts readable text from the uploaded documents.
3. **Job Description Input** — Users provide the job title, description, required skills, and preferred skills.
4. **Few-Shot Prompting** — Curated examples guide the LLM in producing structured evaluations.
5. **LLM Processing** — The locally hosted Qwen 2.5 model generates structured evaluation output through Ollama.
6. **Pydantic Validation** — Generated responses are checked against strict data models and validation rules.
7. **Evidence Verification** — The backend checks whether generated evidence quotations appear in the extracted resume text.
8. **Coverage Calculation** — Requirement coverage is calculated deterministically by the backend.
9. **Candidate Comparison** — Multiple candidates are compared using configurable weighted coverage scores.
10. **Report Generation** — Results are displayed through interactive reports, analytics, and export options.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite |
| Styling | Tailwind CSS |
| Data Visualization | Recharts |
| Backend | Python, FastAPI |
| Data Validation | Pydantic v2 |
| AI / LLM | Ollama, Qwen 2.5 3B |
| Prompting Technique | Few-Shot Prompting |
| Structured Generation | JSON Schema-constrained output |
| Document Processing | PyMuPDF, pypdf, python-docx |
| Testing | Pytest, Node.js test runner |
| Development | VS Code, macOS Terminal, Git, GitHub |

---

## TraceCV — Final Application

TraceCV is the main application developed as part of this project.

### Core Features

- **Resume Processing:** Upload and extract content from PDF and DOCX resumes.
- **Few-Shot Prompting:** Uses two curated examples to guide structured resume evaluation.
- **Structured Output Validation:** Applies JSON Schema-constrained generation and strict Pydantic v2 validation.
- **Evidence-Based Evaluation:** Displays supporting resume quotations for evaluated skills and requirements.
- **Candidate Ranking:** Calculates weighted scores using required and preferred skill coverage.
- **Batch Screening:** Processes multiple resumes and isolates individual candidate failures.
- **Comparison Dashboard:** Provides ranked candidate comparisons, filtering, sorting, and visual analytics.
- **Evidence Matrix:** Allows reviewers to inspect requirement-level evidence.
- **Export Options:** Supports CSV, JSON, and print-friendly reports.
- **Screening History:** Maintains locally stored screening history.
- **Methodology Inspector:** Exposes the prompting and validation methodology.
- **System Diagnostics:** Displays backend, Ollama, and document parser status.

### Detailed Documentation

For installation instructions, architecture, API endpoints, configuration, testing, and troubleshooting, see:

**[TraceCV — Detailed README](./TraceCV/README.md)**

---

## Candidate Ranking Methodology

Candidate comparison is performed using deterministic backend calculations rather than asking the LLM to select a winner.

The default weighted formula is:

\[
\text{Overall Evidence Match} =
(0.70 \times \text{Required Coverage}) +
(0.30 \times \text{Preferred Coverage})
\]

The weights are configurable.

The ranking engine also uses deterministic tie-breaking criteria, including required coverage, preferred coverage, and verified evidence counts.

**Important:** A missing quotation is treated as *No evidence found*, not proof that a candidate lacks a particular skill. Ranking results represent evidence coverage against the supplied job requirements, not a definitive assessment of a person's ability or suitability.

---

## Responsible AI and Privacy

The project incorporates several safeguards:

- Uses a locally hosted LLM through Ollama; no paid external AI API is required for the configured workflow.
- Uses strict Pydantic validation to enforce expected output structures.
- Checks whether evidence quotations appear in extracted resume text.
- Calculates coverage and ranking scores using deterministic backend logic.
- Avoids using demographic or personal attributes in candidate ranking.
- Does not treat missing evidence as proof of missing capability.
- Keeps screening history in browser `localStorage`.
- Avoids logging complete resumes, prompts, or raw model responses.

**Methodological limitation:** Structural validation and quotation matching improve output reliability, but they do not independently establish whether every statement in a resume is factually true or whether a quotation is semantically sufficient evidence.

---

## Repository Structure

```text
KLH-CSE-Y25-Team-4-ResumeScreening/
│
├── TraceCV/
│   ├── src/                 # React frontend
│   ├── backend/             # FastAPI backend
│   ├── tests/               # Frontend and backend tests
│   ├── samples/             # Sample resumes and job descriptions
│   ├── package.json
│   └── README.md            # Detailed TraceCV documentation
│
└── README.md                # Main project overview
```

The repository also retains earlier project review materials and documentation.

---

## Running the Project

TraceCV is designed to run locally with Ollama and the Qwen 2.5 3B model.

### Prerequisites

- macOS or another compatible development environment
- Node.js 20+
- Python 3.11+
- Ollama
- Qwen 2.5 3B model

### Quick Start

**1. Clone the repository**

```bash
git clone https://github.com/siribillakanti/KLH-CSE-Y25-Team-4-ResumeScreening.git
cd KLH-CSE-Y25-Team-4-ResumeScreening/TraceCV
```

**2. Start Ollama**

```bash
ollama pull qwen2.5:3b
ollama serve
```

**3. Start the backend**

```bash
cd backend
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp -n .env.example .env
uvicorn app.main:app --reload --port 8000
```

**4. Start the frontend**

Open another terminal:

```bash
cd KLH-CSE-Y25-Team-4-ResumeScreening/TraceCV
npm install
cp -n .env.example .env
npm run dev
```

Open the application at:

`http://localhost:3000`

For complete setup instructions and troubleshooting, refer to the [TraceCV README](./TraceCV/README.md).

---

## Testing

The project includes automated backend and frontend tests.

**Backend**

```bash
cd backend
source .venv/bin/activate
pytest -v
```

**Frontend**

```bash
npm run lint
npm test
npm run build
```

---

## Project Team

**Team 4 — KL University**

- Siri Billakanti
- Bhavana

---

## Academic Context

Developed as part of the academic project **Resume Screening using Few-Shot Prompting and Pydantic Validation**.

The project demonstrates the integration of Generative AI, prompt engineering, backend validation, document processing, and full-stack application development into a practical decision-support system.

---

## License

This repository is intended for academic and educational purposes. Please contact the project contributors before reusing or redistributing project-specific materials.
