import type { CandidateEvaluation, JobDescriptionInput } from '../types/screening';

/**
 * Demonstration preview records used solely to showcase the Dashboard and
 * Evaluation Results interfaces prior to connecting the Python FastAPI backend.
 * Every record explicitly sets `isDemonstrationData: true`.
 */
export const SAMPLE_JOB_PRESET: JobDescriptionInput = {
  jobTitle: 'Junior Backend & Applied ML Engineer',
  department: 'Platform Engineering',
  description:
    'We are seeking a Backend & Applied ML Engineer to build Python APIs, design structured LLM extraction workflows, and maintain reliable relational data pipelines. Candidates should have hands-on experience with FastAPI, Pydantic data validation, PostgreSQL, and production software testing.',
  requiredSkills: [
    'Python',
    'FastAPI',
    'Pydantic',
    'PostgreSQL',
    'REST API Design',
    '2+ Years Backend Experience',
  ],
  preferredSkills: [
    'Docker',
    'LLM Prompt Engineering',
    'Pytest',
    'Redis',
  ],
};

export const MOCK_DEMONSTRATION_EVALUATIONS: CandidateEvaluation[] = [
  {
    evaluationId: 'DEMO-EVAL-2026-001',
    isDemonstrationData: true,
    promptStrategy: 'few-shot',
    modelName: 'Preview Schema Fixture (Mock)',
    evaluatedAt: '2026-11-28T10:15:00Z',
    resumeFile: {
      fileName: 'ananya_deshmukh_resume.pdf',
      fileSizeBytes: 248320,
      fileType: 'PDF',
      mimeType: 'application/pdf',
      pageCount: 2,
      extractedCharCount: 4180,
    },
    jobTitle: 'Junior Backend & Applied ML Engineer',
    candidate: {
      fullName: 'Ananya Deshmukh',
      email: 'ananya.deshmukh@example.edu',
      phone: '+91 98204 11290',
      location: 'Bengaluru, India',
      linkedinUrl: 'linkedin.com/in/ananyadeshmukh',
      githubOrPortfolioUrl: 'github.com/ananyad-dev',
      currentRoleOrStatus: 'Software Engineer (Backend), FinStack Labs',
    },
    education: [
      {
        institution: 'National Institute of Technology Karnataka',
        degree: 'B.Tech in Computer Science and Engineering',
        fieldOfStudy: 'Computer Science',
        graduationPeriod: '2020 – 2024',
        gpaOrGrade: '8.94 / 10.0 CGPA',
      },
    ],
    experience: [
      {
        roleTitle: 'Software Engineer — Backend Services',
        organization: 'FinStack Labs',
        duration: 'Jun 2024 – Present (2 yrs 5 mos)',
        highlights: [
          'Built and maintained 18 RESTful microservices in Python 3.11 and FastAPI handling 120k daily webhook validations.',
          'Implemented strict request/response serialization contracts using Pydantic v2 models and custom field validators.',
          'Managed PostgreSQL schemas, Alembic migrations, and connection pooling with SQLAlchemy async drivers.',
        ],
      },
      {
        roleTitle: 'Machine Learning Engineering Intern',
        organization: 'ClarifyDocs AI',
        duration: 'May 2023 – Aug 2023 (4 mos)',
        highlights: [
          'Designed few-shot prompt templates to extract invoice line items into validated JSON schemas.',
          'Wrote automated Pytest integration suites achieving 88% branch coverage on parser modules.',
        ],
      },
    ],
    extractedSkills: [
      'Python',
      'FastAPI',
      'Pydantic v2',
      'PostgreSQL',
      'SQLAlchemy',
      'REST APIs',
      'Pytest',
      'Git',
      'Few-Shot Prompting',
      'Alembic',
    ],
    matchedRequirements: [
      {
        id: 'req-1',
        requirement: 'Python',
        category: 'required',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Built and maintained 18 RESTful microservices in Python 3.11 and FastAPI handling 120k daily webhook validations.',
            resumeSection: 'Experience • FinStack Labs',
            relevanceNote: 'Production usage of Python 3.11 over 2+ years.',
          },
        ],
      },
      {
        id: 'req-2',
        requirement: 'FastAPI',
        category: 'required',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Built and maintained 18 RESTful microservices in Python 3.11 and FastAPI handling 120k daily webhook validations.',
            resumeSection: 'Experience • FinStack Labs',
            relevanceNote: 'Direct production microservice ownership in FastAPI.',
          },
        ],
      },
      {
        id: 'req-3',
        requirement: 'Pydantic',
        category: 'required',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Implemented strict request/response serialization contracts using Pydantic v2 models and custom field validators.',
            resumeSection: 'Experience • FinStack Labs',
            relevanceNote: 'Explicit experience with Pydantic v2 models and validators.',
          },
        ],
      },
      {
        id: 'req-4',
        requirement: 'PostgreSQL',
        category: 'required',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Managed PostgreSQL schemas, Alembic migrations, and connection pooling with SQLAlchemy async drivers.',
            resumeSection: 'Experience • FinStack Labs',
            relevanceNote: 'Demonstrates schema management and async driver tuning.',
          },
        ],
      },
      {
        id: 'req-5',
        requirement: 'REST API Design',
        category: 'required',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Built and maintained 18 RESTful microservices in Python 3.11 and FastAPI handling 120k daily webhook validations.',
            resumeSection: 'Experience • FinStack Labs',
            relevanceNote: 'Directly references RESTful service design and maintenance.',
          },
        ],
      },
      {
        id: 'req-6',
        requirement: '2+ Years Backend Experience',
        category: 'required',
        matchStrength: 'strong',
        evidence: [
          {
            quote: 'Software Engineer — Backend Services, FinStack Labs (Jun 2024 – Present)',
            resumeSection: 'Experience Timeline',
            relevanceNote: 'Exceeds 2-year minimum threshold with ~2.4 years full-time.',
          },
        ],
      },
      {
        id: 'req-7',
        requirement: 'LLM Prompt Engineering',
        category: 'preferred',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Designed few-shot prompt templates to extract invoice line items into validated JSON schemas.',
            resumeSection: 'Experience • ClarifyDocs AI',
            relevanceNote: 'Applied few-shot prompting directly to structured extraction.',
          },
        ],
      },
      {
        id: 'req-8',
        requirement: 'Pytest',
        category: 'preferred',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Wrote automated Pytest integration suites achieving 88% branch coverage on parser modules.',
            resumeSection: 'Experience • ClarifyDocs AI',
            relevanceNote: 'Confirmed automated integration testing using Pytest.',
          },
        ],
      },
    ],
    missingRequirements: [
      {
        id: 'gap-1',
        requirement: 'Docker',
        category: 'preferred',
        classification: 'missing_evidence',
        rationale:
          'Containerization or Docker usage is not mentioned anywhere in the resume text. This indicates missing resume evidence rather than a confirmed inability.',
        contradictingExcerpt: null,
      },
      {
        id: 'gap-2',
        requirement: 'Redis',
        category: 'preferred',
        classification: 'missing_evidence',
        rationale:
          'No caching layer or Redis tooling appears in the skills list or project descriptions; unverified from submitted document.',
        contradictingExcerpt: null,
      },
    ],
    preliminaryScore: 91,
    scoreBreakdown: {
      requiredCoverage: 100,
      preferredCoverage: 50,
      experienceRelevance: 92,
    },
    evaluationExplanation:
      'Strong alignment across all six required criteria with verbatim evidence of Python, FastAPI, Pydantic v2, and PostgreSQL in production. Two preferred tools (Docker and Redis) lack mention in the resume and are recorded as missing evidence for technical interview follow-up rather than confirmed skill gaps.',
    validation: {
      status: 'passed',
      schemaName: 'CandidateEvaluationSchema',
      schemaVersion: '1.2.0',
      validatedAt: '2026-11-28T10:15:01Z',
      retryCount: 0,
      checks: [
        { field: 'candidate', rule: 'Required nested object with non-empty fullName', passed: true },
        {
          field: 'matchedRequirements',
          rule: 'Every matched requirement includes >= 1 verbatim evidence quote',
          passed: true,
        },
        {
          field: 'missingRequirements',
          rule: 'Classification restricted to missing_evidence | confirmed_lack',
          passed: true,
        },
        { field: 'preliminaryScore', rule: 'Integer bounded within [0, 100]', passed: true },
      ],
      errorMessages: [],
    },
  },
  {
    evaluationId: 'DEMO-EVAL-2026-002',
    isDemonstrationData: true,
    promptStrategy: 'few-shot',
    modelName: 'Preview Schema Fixture (Mock)',
    evaluatedAt: '2026-11-27T16:40:00Z',
    resumeFile: {
      fileName: 'rohan_kulkarni_cv.docx',
      fileSizeBytes: 184900,
      fileType: 'DOCX',
      mimeType:
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      pageCount: 1,
      extractedCharCount: 2940,
    },
    jobTitle: 'Junior Backend & Applied ML Engineer',
    candidate: {
      fullName: 'Rohan Kulkarni',
      email: 'rohan.kulkarni@example.com',
      phone: '+91 97655 43018',
      location: 'Pune, India',
      linkedinUrl: 'linkedin.com/in/rohankulkarni-cs',
      githubOrPortfolioUrl: 'github.com/rkulkarni99',
      currentRoleOrStatus: 'Final-Year B.E. Student & Backend Intern',
    },
    education: [
      {
        institution: 'Pune Institute of Computer Technology',
        degree: 'B.E. in Information Technology (Expected May 2027)',
        fieldOfStudy: 'Information Technology',
        graduationPeriod: '2023 – 2027 (In Progress)',
        gpaOrGrade: '8.60 / 10.0 SGPA',
      },
    ],
    experience: [
      {
        roleTitle: 'Backend Development Intern',
        organization: 'NexaGrid Systems',
        duration: 'May 2026 – Aug 2026 (4 mos)',
        highlights: [
          'Developed internal reporting endpoints using Python and FastAPI for IoT telemetry ingestion.',
          'Containerized local development databases using Docker Compose and wrote unit tests with Pytest.',
        ],
      },
      {
        roleTitle: 'Academic Capstone Project — Smart Query Router',
        organization: 'PICT Dept. of IT',
        duration: 'Jan 2026 – Apr 2026',
        highlights: [
          'Implemented prompt classification workflows using OpenAI API and basic JSON parsing.',
        ],
      },
    ],
    extractedSkills: [
      'Python',
      'FastAPI',
      'Docker Compose',
      'Pytest',
      'MySQL',
      'Git',
      'REST APIs',
    ],
    matchedRequirements: [
      {
        id: 'req-1',
        requirement: 'Python',
        category: 'required',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Developed internal reporting endpoints using Python and FastAPI for IoT telemetry ingestion.',
            resumeSection: 'Experience • NexaGrid Systems',
            relevanceNote: 'Applied Python during 4-month backend internship.',
          },
        ],
      },
      {
        id: 'req-2',
        requirement: 'FastAPI',
        category: 'required',
        matchStrength: 'partial',
        evidence: [
          {
            quote:
              'Developed internal reporting endpoints using Python and FastAPI for IoT telemetry ingestion.',
            resumeSection: 'Experience • NexaGrid Systems',
            relevanceNote: 'Internship-level endpoint creation with FastAPI.',
          },
        ],
      },
      {
        id: 'req-3',
        requirement: 'REST API Design',
        category: 'required',
        matchStrength: 'partial',
        evidence: [
          {
            quote:
              'Developed internal reporting endpoints using Python and FastAPI for IoT telemetry ingestion.',
            resumeSection: 'Experience • NexaGrid Systems',
            relevanceNote: 'Built internal HTTP reporting endpoints.',
          },
        ],
      },
      {
        id: 'req-4',
        requirement: 'Docker',
        category: 'preferred',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Containerized local development databases using Docker Compose and wrote unit tests with Pytest.',
            resumeSection: 'Experience • NexaGrid Systems',
            relevanceNote: 'Direct Docker Compose usage documented.',
          },
        ],
      },
      {
        id: 'req-5',
        requirement: 'Pytest',
        category: 'preferred',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Containerized local development databases using Docker Compose and wrote unit tests with Pytest.',
            resumeSection: 'Experience • NexaGrid Systems',
            relevanceNote: 'Unit testing experience with Pytest.',
          },
        ],
      },
    ],
    missingRequirements: [
      {
        id: 'gap-1',
        requirement: '2+ Years Backend Experience',
        category: 'required',
        classification: 'confirmed_lack',
        rationale:
          'Resume timeline explicitly documents a single 4-month internship (May 2026 – Aug 2026) and ongoing undergraduate enrollment graduating May 2027, confirming the 2-year professional requirement is not yet met.',
        contradictingExcerpt:
          'B.E. in Information Technology (Expected May 2027); Backend Development Intern (May 2026 – Aug 2026, 4 mos)',
      },
      {
        id: 'gap-2',
        requirement: 'Pydantic',
        category: 'required',
        classification: 'missing_evidence',
        rationale:
          'While FastAPI is used, the resume does not explicitly mention Pydantic models or schema validation libraries. Cannot confirm familiarity without interview probing.',
        contradictingExcerpt: null,
      },
      {
        id: 'gap-3',
        requirement: 'PostgreSQL',
        category: 'required',
        classification: 'missing_evidence',
        rationale:
          'Skills list specifies MySQL rather than PostgreSQL; PostgreSQL proficiency is not evidenced in the document.',
        contradictingExcerpt: null,
      },
      {
        id: 'gap-4',
        requirement: 'Redis',
        category: 'preferred',
        classification: 'missing_evidence',
        rationale:
          'No reference to Redis or in-memory caching appears in the submitted CV.',
        contradictingExcerpt: null,
      },
    ],
    preliminaryScore: 54,
    scoreBreakdown: {
      requiredCoverage: 42,
      preferredCoverage: 50,
      experienceRelevance: 58,
    },
    evaluationExplanation:
      'Candidate demonstrates relevant foundational FastAPI, Python, Docker, and Pytest skills from a 4-month internship. However, the timeline explicitly confirms less than 2 years of experience (confirmed gap), and Pydantic/PostgreSQL lack direct evidence in the CV.',
    validation: {
      status: 'passed_after_retry',
      schemaName: 'CandidateEvaluationSchema',
      schemaVersion: '1.2.0',
      validatedAt: '2026-11-27T16:40:03Z',
      retryCount: 1,
      checks: [
        { field: 'candidate', rule: 'Required nested object with non-empty fullName', passed: true },
        {
          field: 'matchedRequirements',
          rule: 'Every matched requirement includes >= 1 verbatim evidence quote',
          passed: true,
        },
        {
          field: 'missingRequirements',
          rule: 'confirmed_lack entries must include contradictingExcerpt',
          passed: true,
          detail: 'Auto-repaired on retry #1 after initial response omitted contradictingExcerpt.',
        },
        { field: 'preliminaryScore', rule: 'Integer bounded within [0, 100]', passed: true },
      ],
      errorMessages: [],
    },
  },
  {
    evaluationId: 'DEMO-EVAL-2026-003',
    isDemonstrationData: true,
    promptStrategy: 'few-shot',
    modelName: 'Preview Schema Fixture (Mock)',
    evaluatedAt: '2026-11-25T14:22:00Z',
    resumeFile: {
      fileName: 'meera_nair_backend_ml.pdf',
      fileSizeBytes: 312450,
      fileType: 'PDF',
      mimeType: 'application/pdf',
      pageCount: 2,
      extractedCharCount: 4610,
    },
    jobTitle: 'Junior Backend & Applied ML Engineer',
    candidate: {
      fullName: 'Meera Nair',
      email: 'meera.nair@example.org',
      phone: '+91 94471 88320',
      location: 'Hyderabad, India',
      linkedinUrl: 'linkedin.com/in/meeranair-ml',
      githubOrPortfolioUrl: 'github.com/meeranair',
      currentRoleOrStatus: 'Data & Backend Engineer, VerveAnalytics',
    },
    education: [
      {
        institution: 'International Institute of Information Technology Hyderabad',
        degree: 'M.Tech in Computer Science',
        fieldOfStudy: 'Artificial Intelligence & Data Systems',
        graduationPeriod: '2022 – 2024',
        gpaOrGrade: '9.12 / 10.0 CGPA',
      },
    ],
    experience: [
      {
        roleTitle: 'Data & Backend Engineer',
        organization: 'VerveAnalytics',
        duration: 'Jul 2024 – Present (2 yrs 4 mos)',
        highlights: [
          'Architected FastAPI inference gateways wrapped with Pydantic request schemas and Redis response caching.',
          'Maintained PostgreSQL analytical stores and containerized deployment images via Docker.',
          'Built few-shot LLM evaluation harnesses with Pytest regression checks.',
        ],
      },
    ],
    extractedSkills: [
      'Python',
      'FastAPI',
      'Pydantic',
      'PostgreSQL',
      'Redis',
      'Docker',
      'Pytest',
      'Few-Shot Prompting',
      'REST APIs',
    ],
    matchedRequirements: [
      {
        id: 'req-1',
        requirement: 'Python',
        category: 'required',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Architected FastAPI inference gateways wrapped with Pydantic request schemas and Redis response caching.',
            resumeSection: 'Experience • VerveAnalytics',
            relevanceNote: 'Core Python backend and inference pipeline development.',
          },
        ],
      },
      {
        id: 'req-2',
        requirement: 'FastAPI',
        category: 'required',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Architected FastAPI inference gateways wrapped with Pydantic request schemas and Redis response caching.',
            resumeSection: 'Experience • VerveAnalytics',
            relevanceNote: 'Production gateway architecture in FastAPI.',
          },
        ],
      },
      {
        id: 'req-3',
        requirement: 'Pydantic',
        category: 'required',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Architected FastAPI inference gateways wrapped with Pydantic request schemas and Redis response caching.',
            resumeSection: 'Experience • VerveAnalytics',
            relevanceNote: 'Explicit Pydantic schema enforcement.',
          },
        ],
      },
      {
        id: 'req-4',
        requirement: 'PostgreSQL',
        category: 'required',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Maintained PostgreSQL analytical stores and containerized deployment images via Docker.',
            resumeSection: 'Experience • VerveAnalytics',
            relevanceNote: 'Direct PostgreSQL database operations.',
          },
        ],
      },
      {
        id: 'req-5',
        requirement: '2+ Years Backend Experience',
        category: 'required',
        matchStrength: 'strong',
        evidence: [
          {
            quote: 'Data & Backend Engineer, VerveAnalytics (Jul 2024 – Present)',
            resumeSection: 'Experience Timeline',
            relevanceNote: 'Over 2 years of continuous backend engineering experience.',
          },
        ],
      },
      {
        id: 'req-6',
        requirement: 'Docker',
        category: 'preferred',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Maintained PostgreSQL analytical stores and containerized deployment images via Docker.',
            resumeSection: 'Experience • VerveAnalytics',
            relevanceNote: 'Containerization via Docker.',
          },
        ],
      },
      {
        id: 'req-7',
        requirement: 'Redis',
        category: 'preferred',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Architected FastAPI inference gateways wrapped with Pydantic request schemas and Redis response caching.',
            resumeSection: 'Experience • VerveAnalytics',
            relevanceNote: 'Implemented Redis caching for inference APIs.',
          },
        ],
      },
      {
        id: 'req-8',
        requirement: 'LLM Prompt Engineering',
        category: 'preferred',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Built few-shot LLM evaluation harnesses with Pytest regression checks.',
            resumeSection: 'Experience • VerveAnalytics',
            relevanceNote: 'Direct LLM prompt evaluation experience.',
          },
        ],
      },
      {
        id: 'req-9',
        requirement: 'Pytest',
        category: 'preferred',
        matchStrength: 'strong',
        evidence: [
          {
            quote:
              'Built few-shot LLM evaluation harnesses with Pytest regression checks.',
            resumeSection: 'Experience • VerveAnalytics',
            relevanceNote: 'Automated regression testing with Pytest.',
          },
        ],
      },
    ],
    missingRequirements: [
      {
        id: 'gap-1',
        requirement: 'REST API Design',
        category: 'required',
        classification: 'missing_evidence',
        rationale:
          'FastAPI inference gateways are described, though explicit REST API design conventions (versioning, OpenAPI specs, status semantics) are not detailed verbatim in the resume text.',
        contradictingExcerpt: null,
      },
    ],
    preliminaryScore: 95,
    scoreBreakdown: {
      requiredCoverage: 92,
      preferredCoverage: 100,
      experienceRelevance: 96,
    },
    evaluationExplanation:
      'High alignment across both required and preferred technical competencies, supported by M.Tech research background and 2+ years of production FastAPI, Pydantic, PostgreSQL, Redis, and LLM evaluation work.',
    validation: {
      status: 'passed',
      schemaName: 'CandidateEvaluationSchema',
      schemaVersion: '1.2.0',
      validatedAt: '2026-11-25T14:22:01Z',
      retryCount: 0,
      checks: [
        { field: 'candidate', rule: 'Required nested object with non-empty fullName', passed: true },
        {
          field: 'matchedRequirements',
          rule: 'Every matched requirement includes >= 1 verbatim evidence quote',
          passed: true,
        },
        {
          field: 'missingRequirements',
          rule: 'Classification restricted to missing_evidence | confirmed_lack',
          passed: true,
        },
        { field: 'preliminaryScore', rule: 'Integer bounded within [0, 100]', passed: true },
      ],
      errorMessages: [],
    },
  },
];
