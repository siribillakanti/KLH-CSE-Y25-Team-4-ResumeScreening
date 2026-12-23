import type { JobInput, ScreenResponse } from '../types/screening';

/**
 * Clearly labeled fictional sample job description used for testing and demo input.
 * Note: System instructions and few-shot prompt examples are intentionally NOT duplicated
 * here — MethodologyView fetches them directly from GET /api/v1/methodology on FastAPI.
 */
export const SAMPLE_JOB_INPUT: JobInput = {
  jobTitle: 'Junior Machine Learning Engineer',
  jobDescription:
    'We are seeking a Junior Machine Learning Engineer to build and evaluate supervised NLP and tabular prediction pipelines. The engineer will clean datasets, train scikit-learn and PyTorch models, expose inference endpoints with FastAPI, write automated tests, and collaborate with product analysts to interpret model metrics. Experience with Docker containers, SQL analytics, and CI/CD workflows is helpful.',
  requiredSkills: [
    'Python',
    'scikit-learn',
    'PyTorch',
    'FastAPI',
    'SQL',
    'Git',
  ],
  preferredSkills: [
    'Docker',
    'MLflow',
    'Kubernetes',
    'Unit Testing (pytest)',
  ],
};

/**
 * Static sample report preview ONLY displayed when the user explicitly clicks
 * "Preview Sample Report". Never used as a silent fallback when live screening fails.
 */
export const STATIC_SAMPLE_REPORT_PREVIEW: ScreenResponse = {
  evaluation_id: 'static-sample-preview',
  evaluated_at: '2026-04-12T10:30:00Z',
  job_title: 'Junior Machine Learning Engineer',
  source_filename: 'sample_candidate_resume.pdf (Fictional Sample)',
  source_file_type: 'pdf',
  extracted_char_count: 2140,
  is_static_sample: true,
  evaluation: {
    candidate_name: 'Ananya Deshmukh',
    contact: {
      email: 'ananya.deshmukh@example.edu',
      phone: '+1 (555) 014-8821',
      location: 'Austin, TX',
      linkedin: 'linkedin.com/in/ananya-deshmukh-sample',
      github: 'github.com/ananya-ml-sample',
      portfolio: null,
    },
    professional_summary:
      'Final-year Computer Science undergraduate focused on applied NLP, model evaluation pipelines, and Python backend services.',
    education: [
      {
        institution: 'State University of Texas',
        degree: 'B.S. in Computer Science',
        field_of_study: 'Machine Learning & Data Systems',
        graduation_year: '2026',
        details: 'GPA: 3.82/4.00 · Coursework: Statistical Learning, Database Systems, Distributed Computing',
      },
    ],
    experience: [
      {
        title: 'Machine Learning Research Intern',
        organization: 'Civic Data Lab',
        duration: 'May 2025 – Aug 2025',
        summary:
          'Prepared structured text datasets, trained scikit-learn baseline classifiers, and built a FastAPI evaluation service with automated pytest checks.',
        evidence_quote:
          'Trained scikit-learn classification pipelines achieving macro-F1 of 0.84 and wrapped inference in a FastAPI REST endpoint.',
      },
      {
        title: 'Undergraduate Teaching Assistant',
        organization: 'Department of Computer Science',
        duration: 'Sep 2024 – May 2025',
        summary:
          'Guided 65 students through Python scripting, SQL relational querying, and Git collaborative version control workflows.',
        evidence_quote:
          'Led weekly lab sessions covering Python data analysis, SQL joins, and Git pull-request reviews.',
      },
    ],
    projects: [
      {
        name: 'ClauseCheck — Contract Clause Classifier',
        description:
          'Fine-tuned a lightweight PyTorch text classifier and containerized the FastAPI inference API with Docker for reproducible local benchmarking.',
        technologies: ['Python', 'PyTorch', 'FastAPI', 'Docker', 'pytest'],
        evidence_quote:
          'Implemented a PyTorch multi-label classifier and packaged the FastAPI serving layer using Docker Compose.',
      },
      {
        name: 'Campus Energy Demand Forecast',
        description:
          'Cleaned hourly meter logs in SQL and compared regression baselines using scikit-learn cross-validation.',
        technologies: ['Python', 'SQL', 'scikit-learn', 'Pandas'],
        evidence_quote:
          'Extracted 18 months of hourly telemetry via SQL and benchmarked RandomForest and Ridge models in scikit-learn.',
      },
    ],
    extracted_skills: [
      {
        name: 'Python',
        category: 'Languages',
        evidence_quote: 'Led weekly lab sessions covering Python data analysis',
      },
      {
        name: 'SQL',
        category: 'Data & Databases',
        evidence_quote: 'Extracted 18 months of hourly telemetry via SQL',
      },
      {
        name: 'scikit-learn',
        category: 'ML & AI',
        evidence_quote: 'Trained scikit-learn classification pipelines achieving macro-F1 of 0.84',
      },
      {
        name: 'PyTorch',
        category: 'ML & AI',
        evidence_quote: 'Implemented a PyTorch multi-label classifier',
      },
      {
        name: 'FastAPI',
        category: 'Frameworks & APIs',
        evidence_quote: 'wrapped inference in a FastAPI REST endpoint',
      },
      {
        name: 'Docker',
        category: 'Cloud & DevOps',
        evidence_quote: 'packaged the FastAPI serving layer using Docker Compose',
      },
      {
        name: 'Git',
        category: 'Developer Tools',
        evidence_quote: 'SQL joins, and Git pull-request reviews',
      },
      {
        name: 'pytest',
        category: 'Testing',
        evidence_quote: 'built a FastAPI evaluation service with automated pytest checks',
      },
      {
        name: 'Pandas',
        category: 'Data & Databases',
        evidence_quote: 'Cleaned and aggregated tabular datasets using Pandas',
      },
    ],
    matched_required_skills: ['Python', 'scikit-learn', 'PyTorch', 'FastAPI', 'SQL', 'Git'],
    matched_preferred_skills: ['Docker', 'Unit Testing (pytest)'],
    missing_evidence_requirements: ['MLflow', 'Kubernetes'],
    requirement_assessments: [
      {
        requirement: 'Python',
        tier: 'required',
        status: 'supported',
        category: 'Languages',
        evidence_quote: 'Led weekly lab sessions covering Python data analysis, SQL joins, and Git pull-request reviews.',
        source_section: 'Experience',
        explanation: 'Explicitly documented in teaching assistant duties and across both technical projects.',
      },
      {
        requirement: 'scikit-learn',
        tier: 'required',
        status: 'supported',
        category: 'ML & AI',
        evidence_quote: 'Trained scikit-learn classification pipelines achieving macro-F1 of 0.84',
        source_section: 'Experience',
        explanation: 'Directly evidenced during the Civic Data Lab internship and energy forecasting project.',
      },
      {
        requirement: 'PyTorch',
        tier: 'required',
        status: 'supported',
        category: 'ML & AI',
        evidence_quote: 'Implemented a PyTorch multi-label classifier',
        source_section: 'Projects',
        explanation: 'Explicitly cited as the modeling framework in the ClauseCheck capstone project.',
      },
      {
        requirement: 'FastAPI',
        tier: 'required',
        status: 'supported',
        category: 'Frameworks & APIs',
        evidence_quote: 'wrapped inference in a FastAPI REST endpoint.',
        source_section: 'Experience',
        explanation: 'Resume records building FastAPI endpoints in both research internship and project work.',
      },
      {
        requirement: 'SQL',
        tier: 'required',
        status: 'supported',
        category: 'Data & Databases',
        evidence_quote: 'Extracted 18 months of hourly telemetry via SQL',
        source_section: 'Projects',
        explanation: 'Evidenced by hourly telemetry extraction and teaching SQL join labs.',
      },
      {
        requirement: 'Git',
        tier: 'required',
        status: 'supported',
        category: 'Developer Tools',
        evidence_quote: 'SQL joins, and Git pull-request reviews.',
        source_section: 'Experience',
        explanation: 'Resume directly notes leading lab sessions involving Git pull-request workflows.',
      },
      {
        requirement: 'Docker',
        tier: 'preferred',
        status: 'supported',
        category: 'Cloud & DevOps',
        evidence_quote: 'packaged the FastAPI serving layer using Docker Compose.',
        source_section: 'Projects',
        explanation: 'Containerization via Docker Compose is explicitly stated in the ClauseCheck project.',
      },
      {
        requirement: 'Unit Testing (pytest)',
        tier: 'preferred',
        status: 'supported',
        category: 'Testing',
        evidence_quote: 'built a FastAPI evaluation service with automated pytest checks.',
        source_section: 'Experience',
        explanation: 'Automated testing with pytest is explicitly referenced in internship responsibilities.',
      },
      {
        requirement: 'MLflow',
        tier: 'preferred',
        status: 'no_evidence',
        category: 'ML & AI',
        evidence_quote: null,
        source_section: null,
        explanation:
          'No resume evidence found mentioning MLflow. Absence of mention does not confirm the candidate lacks experiment-tracking experience.',
      },
      {
        requirement: 'Kubernetes',
        tier: 'preferred',
        status: 'no_evidence',
        category: 'Cloud & DevOps',
        evidence_quote: null,
        source_section: null,
        explanation:
          'No resume evidence found mentioning Kubernetes. Absence of mention does not confirm the candidate lacks container orchestration skills.',
      },
    ],
    evaluation_explanation:
      'The supplied fictional sample resume explicitly evidences all 6 evaluated required skills (Python, scikit-learn, PyTorch, FastAPI, SQL, Git) and 2 of 4 preferred skills (Docker, Unit Testing with pytest). No resume evidence was found for MLflow or Kubernetes. These observations summarize textual coverage in the document and do not represent a hiring decision or probability.',
    coverage: {
      required_supported: 6,
      required_total: 6,
      required_coverage_percent: 100.0,
      preferred_supported: 2,
      preferred_total: 4,
      preferred_coverage_percent: 50.0,
      overall_supported: 8,
      overall_total: 10,
      overall_coverage_percent: 80.0,
      formula_description: '(Number of requirements supported by resume evidence / Total evaluated requirements) × 100',
    },
  },
  validation: {
    schema_name: 'LLMEvaluationPayload',
    pydantic_version: '2.x (Static Sample Preview)',
    status: 'validated',
    generation_mode: 'json_schema',
    generation_fallback_reason: null,
    retry_count: 0,
    model_name: 'qwen2.5:3b (illustrative sample)',
    prompt_strategy: 'Few-Shot Prompting (2 input-output examples)',
    few_shot_example_count: 2,
    validation_note:
      'Static preview only — not generated by a live Ollama call. On live runs, Pydantic v2 validates JSON types, required fields, list structures, and numeric bounds, which verifies schema structure rather than factual truth of resume claims.',
  },
  raw_validated_json: {
    note: 'Static preview matching the TraceCV ScreenResponse Pydantic v2 schema.',
    candidate_name: 'Ananya Deshmukh',
    matched_required_skills: ['Python', 'scikit-learn', 'PyTorch', 'FastAPI', 'SQL', 'Git'],
    matched_preferred_skills: ['Docker', 'Unit Testing (pytest)'],
    missing_evidence_requirements: ['MLflow', 'Kubernetes'],
    coverage: {
      required_supported: 6,
      required_total: 6,
      required_coverage_percent: 100,
      preferred_supported: 2,
      preferred_total: 4,
      preferred_coverage_percent: 50,
      overall_supported: 8,
      overall_total: 10,
      overall_coverage_percent: 80,
    },
  },
};
