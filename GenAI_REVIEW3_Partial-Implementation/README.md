# Resume Screening using Few-Shot Prompting and Pydantic Validation

Academic **Review 3** frontend prototype for a Computer Science Generative AI project. The application provides a clean interface for uploading resumes, specifying job requirements, inspecting structured candidate results, and explaining the six-stage Few-Shot + Pydantic pipeline.

> **Prototype Transparency Note**  
> This repository contains the frontend application prepared for modular integration with a Python FastAPI backend (`src/services/api.ts`). No fake AI inference is performed in the browser. Sample fixtures in `src/data/mockEvaluations.ts` are clearly labelled as demonstration data and never claim that live Few-Shot Prompting or Pydantic validation has executed.

---

## Tech Stack

- **React 19** + **TypeScript**
- **Vite 6**
- **Tailwind CSS v4**
- **Lucide React** icons

---

## Review 3 Pages

1. **Dashboard** — Welcome overview, direct action to screen a resume, and a prototype status indicator showing frontend/backend connectivity.
2. **Resume Screening** — PDF and DOCX resume upload, job title, job description, required skills, preferred skills, and Few-Shot Prompting as the primary evaluation strategy.
3. **Candidate Results** — Focused four-section output view:
   - Screening Summary
   - Extracted Skills
   - Requirement Matching with resume evidence (distinguishing missing evidence from confirmed gaps)
   - Pydantic Validation Status (explicitly indicating when viewing unexecuted demonstration samples vs. live backend responses)
4. **Methodology** — Six-stage pipeline (`Resume Input → Text Extraction → Few-Shot Prompting → LLM Evaluation → Pydantic Validation → Structured Report`) with concise stage explanations.

*(Experiments and Settings pages are deferred from primary navigation until the final Review 4 release.)*

---

## Installation & Running Locally

```bash
cd resume-screening-frontend
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

---

## FastAPI Integration Contract

Defined in `src/types/screening.ts` and `src/services/api.ts` (targeting `VITE_API_BASE_URL` or `http://localhost:8000` by default):

- `GET /api/v1/health` — Backend availability check
- `POST /api/v1/screen` — Multipart upload (`resume_file`, `job_title`, `job_description`, `required_skills`, `preferred_skills`, `prompt_strategy`)
- `GET /api/v1/evaluations` — Stored candidate evaluation records
