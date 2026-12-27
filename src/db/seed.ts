import { count, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  profile,
  website_settings,
  education,
  work_experience,
  skill_categories,
  skills,
  services,
  project_categories,
  projects,
  cv_documents,
  social_media,
  activity_logs,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

async function resetSerialSequence(tableName: string): Promise<void> {
  try {
    await db.execute(
      sql.raw(
        `SELECT setval(pg_get_serial_sequence('${tableName}', 'id'), COALESCE((SELECT MAX(id) FROM "${tableName}"), 1), true);`
      )
    );
  } catch (err) {
    console.warn(`Could not reset serial sequence for ${tableName}:`, err);
  }
}

export async function runSeedIfEmpty(): Promise<void> {
  const existing = await db.select({ total: count() }).from(profile);
  if ((existing[0]?.total ?? 0) > 0) {
    return;
  }

  await db
    .insert(profile)
    .values({
      id: 1,
      full_name: 'Cisse Acquah',
      professional_title: 'Senior Software Engineer & Full-Stack Architect',
      personal_intro:
        'Dedicated Software Engineer with 6+ years of experience designing high-scale web platforms, robust Python/Django APIs, distributed microservices, and reactive user interfaces.',
      bio: 'I am an inventive, product-driven Software Engineer specialising in full-stack architecture, clean OOP paradigms, and enterprise web solutions. Over the course of my career, I have engineered data-heavy backend systems using Python, Django, PostgreSQL, and SQLite, alongside modern frontend ecosystems with TypeScript and React. Passionate about system analysis, cloud reliability, database performance tuning, and practical AI integrations.',
      profile_image:
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80',
      email: 'acquah.cisse1980@gmail.com',
      phone: '+233 24 476 2558',
      location:
        'HSE N0: E57/15, Hot-Coffee Down, Near Buza-11, Opposite the Shia-Mosque Nima-Accra, Ghana',
      career_interests:
        'Distributed Systems Architecture, High-Concurrency Cloud Backends, AI-powered Developer Tools, Event-Driven Architecture, Secure Data Pipelines',
      technical_specialisations:
        'Python, Django Framework, RESTful & GraphQL APIs, PostgreSQL, SQLite, TypeScript, React, Docker, Linux, System Security & CI/CD',
      whatsapp_number: '+233244762558',
    })
    .onConflictDoNothing();

  await db
    .insert(website_settings)
    .values({
      id: 1,
      site_title: 'Cisse Acquah | Senior Software Engineer Portfolio',
      meta_description:
        'Personal portfolio and technical showcase of Cisse Acquah - Senior Software Engineer specialising in Python, Django, React, PostgreSQL, and Scalable Backend Systems.',
      whatsapp_number: '+233244762558',
      hero_headline: 'Engineering Intelligent, Scalable & Reliable Software Solutions',
      hero_subheadline:
        'Specialised in Python/Django backend architecture, robust relational database design, and modern high-performance web applications.',
      visitor_count: 142,
      ai_assistant_enabled: 1,
      ai_assistant_name: 'P.R-Bot',
      ai_welcome_message:
        "Hello! How can I assist you with Cisse Acquah's software projects or career credentials?",
    })
    .onConflictDoNothing();

  await db
    .insert(education)
    .values([
      {
        id: 1,
        degree: 'Bachelor Of Technology In Computer Science (BTech)',
        institution: 'Accra Technical University (ATU)',
        field_of_study: 'Computer Science & Software Engineering',
        start_year: '2024',
        end_year: '2026',
        grade_or_honors: 'Second Class Honours (Distinction)',
        description:
          'Specialized in distributed databases, software verification, AI & ML, and high-performance concurrent computing.',
        order_index: 1,
      },
      {
        id: 2,
        degree: 'Higher National Diploma In Computer Science (HND)',
        institution: 'Accra Technical University (ATU)',
        field_of_study: 'Computing & Information Systems',
        start_year: '2016',
        end_year: '2019',
        grade_or_honors: 'Second Class Honours (2.15)',
        description:
          'Core foundations in data structures, OOP programming, computer architecture, and database management systems.',
        order_index: 2,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(work_experience)
    .values([
      {
        id: 1,
        job_title: 'Software Developer – AI-Powered Guest House Management System',
        company: 'Ivella Executive Guest House',
        location: 'Cape Coast, Ghana',
        start_date: 'Project Development',
        end_date: 'Present',
        is_current: 1,
        description:
          'Designed and developed an AI-powered web-based Guest House Management System to improve hospitality operations through digital automation, centralized management, and intelligent data analysis.',
        accomplishments: [
          'Designed and implemented a Django-based management system for guest registration, room reservations, check-in/check-out, payments, and housekeeping operations.',
          'Developed role-based access control for administrative and operational departments.',
          'Integrated machine learning concepts for occupancy prediction and revenue forecasting.',
          'Implemented intelligent room recommendation capabilities and an AI-powered guest assistance module.',
          'Applied object-oriented programming, relational database design, and modular software architecture to the development process.',
        ].join('\n'),
        order_index: 1,
      },
      {
        id: 2,
        job_title: 'IT Support / Data Management Personnel',
        company: 'Ghana Lands Commission',
        location: 'Ghana',
        start_date: '2019',
        end_date: 'Present',
        is_current: 1,
        description:
          'National Service & Subsequent IT Engagement. Worked within the IT Unit – Data Center, contributing to information processing, digital registration, data management, and IT-related operational activities.',
        accomplishments: [
          'Participated in Ghana Card data entry and information processing operations.',
          'Contributed to the registration of National Service applicants.',
          'Supported voter registration data entry and voter card printing operations.',
          'Assisted with data management and administrative IT activities.',
          'Gained practical experience in handling structured information, supporting digital workflows, and working within an institutional IT environment.',
        ].join('\n'),
        order_index: 2,
      },
      {
        id: 4,
        job_title: 'Bachelor of Technology (B.Tech) – Computer Science',
        company: 'Accra Technical University',
        location: 'Accra, Ghana',
        start_date: '2024',
        end_date: '2026',
        is_current: 0,
        description:
          'Advanced my academic and technical knowledge in Computer Science, with a growing specialization interest in software engineering, artificial intelligence, machine learning, and data analytics.',
        accomplishments: [
          'Advanced understanding of software engineering and system development.',
          'Applied programming and database concepts to practical software projects.',
          'Designed and implemented the Ivella Executive Guest House Management System as a final-year project.',
          'Explored the integration of machine learning into real-world business applications.',
        ].join('\n'),
        order_index: 3,
      },
      {
        id: 3,
        job_title: 'Higher National Diploma (HND) – Computer Science',
        company: 'Accra Technical University (Formerly Accra Polytechnic)',
        location: 'Accra, Ghana',
        start_date: '2016',
        end_date: '2019',
        is_current: 0,
        description:
          'Completed an HND in Computer Science, developing foundational knowledge in programming, database management, software development, computer systems, and information technology.',
        accomplishments: [
          'Developed foundational programming and problem-solving skills.',
          'Acquired practical knowledge of database design and management.',
          'Built an understanding of software development principles and computer systems.',
          'Established the technical foundation for further studies in Computer Science and Software Engineering.',
        ].join('\n'),
        order_index: 4,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(skill_categories)
    .values([
      { id: 1, name: 'Programming Languages', slug: 'languages', order_index: 1 },
      { id: 2, name: 'Backend Development', slug: 'backend', order_index: 2 },
      { id: 3, name: 'Web Development', slug: 'web-dev', order_index: 3 },
      { id: 4, name: 'Frontend Development', slug: 'frontend', order_index: 4 },
      { id: 5, name: 'Databases & Storage', slug: 'databases', order_index: 5 },
      { id: 6, name: 'Artificial Intelligence & ML', slug: 'ai-ml', order_index: 6 },
      { id: 7, name: 'Data Science & Analytics', slug: 'data-science', order_index: 7 },
      { id: 8, name: 'Development Tools & DevOps', slug: 'tools-devops', order_index: 8 },
    ])
    .onConflictDoNothing();

  await db
    .insert(skills)
    .values([
      { id: 1, category_id: 1, name: 'Python', proficiency_percent: 96, icon_class: 'bi bi-code-slash', badge_color: '#3776ab', order_index: 1 },
      { id: 2, category_id: 1, name: 'TypeScript / JavaScript', proficiency_percent: 90, icon_class: 'bi bi-filetype-tsx', badge_color: '#3178c6', order_index: 2 },
      { id: 3, category_id: 1, name: 'SQL (PostgreSQL / SQLite)', proficiency_percent: 94, icon_class: 'bi bi-database', badge_color: '#336791', order_index: 3 },
      { id: 4, category_id: 1, name: 'Bash / Shell Scripting', proficiency_percent: 84, icon_class: 'bi bi-terminal', badge_color: '#4eaa25', order_index: 4 },
      { id: 5, category_id: 1, name: 'Rust (Fundamentals)', proficiency_percent: 72, icon_class: 'bi bi-gear-wide-connected', badge_color: '#dea584', order_index: 5 },
      { id: 6, category_id: 2, name: 'Django & Django REST Framework', proficiency_percent: 98, icon_class: 'bi bi-layers', badge_color: '#092e20', order_index: 1 },
      { id: 7, category_id: 2, name: 'RESTful & GraphQL API Design', proficiency_percent: 94, icon_class: 'bi bi-cloud-arrow-up', badge_color: '#0284c7', order_index: 2 },
      { id: 8, category_id: 2, name: 'Object-Oriented Programming (OOP)', proficiency_percent: 95, icon_class: 'bi bi-diagram-3', badge_color: '#6366f1', order_index: 3 },
      { id: 9, category_id: 2, name: 'Microservices Architecture', proficiency_percent: 88, icon_class: 'bi bi-boxes', badge_color: '#8b5cf6', order_index: 4 },
      { id: 10, category_id: 2, name: 'Authentication (JWT, Session, OAuth2)', proficiency_percent: 92, icon_class: 'bi bi-shield-lock', badge_color: '#10b981', order_index: 5 },
      { id: 11, category_id: 2, name: 'Celery / Redis Task Queues', proficiency_percent: 86, icon_class: 'bi bi-cpu', badge_color: '#ef4444', order_index: 6 },
      { id: 12, category_id: 3, name: 'Django MVT Architecture', proficiency_percent: 96, icon_class: 'bi bi-window-stack', badge_color: '#047857', order_index: 1 },
      { id: 13, category_id: 3, name: 'Web Security (CSRF, XSS, SQLi)', proficiency_percent: 92, icon_class: 'bi bi-shield-check', badge_color: '#059669', order_index: 2 },
      { id: 14, category_id: 3, name: 'WebSockets & Real-time I/O', proficiency_percent: 85, icon_class: 'bi bi-broadcast-pin', badge_color: '#06b6d4', order_index: 3 },
      { id: 15, category_id: 3, name: 'Performance Profiling & Caching', proficiency_percent: 89, icon_class: 'bi bi-speedometer2', badge_color: '#f59e0b', order_index: 4 },
      { id: 16, category_id: 4, name: 'React 19 & Next.js Ecosystem', proficiency_percent: 90, icon_class: 'bi bi-filetype-jsx', badge_color: '#61dafb', order_index: 1 },
      { id: 17, category_id: 4, name: 'HTML5, Modern CSS3 & Tailwind', proficiency_percent: 95, icon_class: 'bi bi-filetype-css', badge_color: '#38bdf8', order_index: 2 },
      { id: 18, category_id: 4, name: 'Bootstrap 5 Framework', proficiency_percent: 94, icon_class: 'bi bi-bootstrap', badge_color: '#7952b3', order_index: 3 },
      { id: 19, category_id: 4, name: 'State Management & Responsive Design', proficiency_percent: 92, icon_class: 'bi bi-phone', badge_color: '#ec4899', order_index: 4 },
      { id: 20, category_id: 5, name: 'PostgreSQL (High Availability)', proficiency_percent: 92, icon_class: 'bi bi-database-fill-check', badge_color: '#336791', order_index: 1 },
      { id: 21, category_id: 5, name: 'SQLite Engine & Schema Optimization', proficiency_percent: 95, icon_class: 'bi bi-database-gear', badge_color: '#003b57', order_index: 2 },
      { id: 22, category_id: 5, name: 'Redis In-Memory Cache', proficiency_percent: 88, icon_class: 'bi bi-lightning-charge', badge_color: '#dc2626', order_index: 3 },
      { id: 23, category_id: 5, name: 'Database Migrations & Constraints', proficiency_percent: 94, icon_class: 'bi bi-arrow-repeat', badge_color: '#14b8a6', order_index: 4 },
      { id: 24, category_id: 6, name: 'Gemini AI & LLM SDK Integration', proficiency_percent: 90, icon_class: 'bi bi-robot', badge_color: '#8b5cf6', order_index: 1 },
      { id: 25, category_id: 6, name: 'RAG Pipelines & Vector Embeddings', proficiency_percent: 84, icon_class: 'bi bi-puzzle', badge_color: '#a855f7', order_index: 2 },
      { id: 26, category_id: 6, name: 'OpenAI / HuggingFace APIs', proficiency_percent: 86, icon_class: 'bi bi-stars', badge_color: '#10b981', order_index: 3 },
      { id: 27, category_id: 7, name: 'Pandas & NumPy Data Processing', proficiency_percent: 86, icon_class: 'bi bi-graph-up', badge_color: '#150458', order_index: 1 },
      { id: 28, category_id: 7, name: 'ETL Data Pipeline Automation', proficiency_percent: 88, icon_class: 'bi bi-funnel', badge_color: '#d97706', order_index: 2 },
      { id: 29, category_id: 7, name: 'Data Visualization & Reporting', proficiency_percent: 85, icon_class: 'bi bi-pie-chart', badge_color: '#0284c7', order_index: 3 },
      { id: 30, category_id: 8, name: 'Docker & Containerization', proficiency_percent: 90, icon_class: 'bi bi-box-seam', badge_color: '#2496ed', order_index: 1 },
      { id: 31, category_id: 8, name: 'Git & Collaborative Version Control', proficiency_percent: 96, icon_class: 'bi bi-git', badge_color: '#f05032', order_index: 2 },
      { id: 32, category_id: 8, name: 'Linux Server Administration (Ubuntu)', proficiency_percent: 91, icon_class: 'bi bi-ubuntu', badge_color: '#e95420', order_index: 3 },
      { id: 33, category_id: 8, name: 'CI/CD Pipelines (GitHub Actions)', proficiency_percent: 89, icon_class: 'bi bi-check-all', badge_color: '#2088ff', order_index: 4 },
    ])
    .onConflictDoNothing();

  await db
    .insert(services)
    .values([
      {
        id: 1,
        title: 'Web Application Development',
        icon_class: 'bi bi-browser-chrome',
        short_description: 'Building responsive, scalable, and cross-browser compliant applications.',
        full_description:
          'End-to-end full stack web application engineering utilizing modern architectural patterns. Clean separation of concerns, resilient UX, and seamless backend services.',
        key_deliverables:
          'Interactive SPAs, Server-side rendered interfaces, responsive UI for mobile/desktop, production-ready deployments.',
        order_index: 1,
      },
      {
        id: 2,
        title: 'Backend Development',
        icon_class: 'bi bi-hdd-network',
        short_description: 'High-performance API servers and scalable business logic architectures.',
        full_description:
          'Robust backend engineering focused on throughput, data validation, domain-driven design, and strict test coverage.',
        key_deliverables:
          'Modular services, clean OOP class design, background worker integration, high-concurrency request handling.',
        order_index: 2,
      },
      {
        id: 3,
        title: 'Database Design & Management',
        icon_class: 'bi bi-database-check',
        short_description: 'Normalized relational data structures, indexing, and tuning.',
        full_description:
          'Expert schema modeling in PostgreSQL and SQLite with strict referential integrity, automated migration paths, and query optimization.',
        key_deliverables:
          'Entity Relationship Models, ACID compliance guarantees, zero-downtime schema migrations, query profiling.',
        order_index: 3,
      },
      {
        id: 4,
        title: 'API Development & Integration',
        icon_class: 'bi bi-bezier2',
        short_description: 'Secure RESTful & GraphQL endpoints with granular authentication.',
        full_description:
          'Crafting enterprise-grade API ecosystems with comprehensive OpenAPI documentation, rate limiting, and 3rd-party webhook integrations.',
        key_deliverables:
          'Standardized REST endpoints, JWT/Bearer token authorization, rate-limiting policies, comprehensive Postman docs.',
        order_index: 4,
      },
      {
        id: 5,
        title: 'Django Application Development',
        icon_class: 'bi bi-file-earmark-code',
        short_description: 'MVT-driven Django web systems and Django REST Framework.',
        full_description:
          'Leveraging the power of Django for batteries-included security, ORM efficiency, template inheritance, and built-in administrative workflows.',
        key_deliverables:
          'Custom Django apps, tailored ModelAdmin modules, dynamic forms with CSRF validation, signals and middleware.',
        order_index: 5,
      },
      {
        id: 6,
        title: 'AI-Based System Development',
        icon_class: 'bi bi-cpu',
        short_description: 'Intelligent agents, retrieval pipelines, and smart automation.',
        full_description:
          'Infusing software applications with cutting-edge Large Language Models, semantic search, automated document ingestion, and prompt workflows.',
        key_deliverables:
          'Gemini / OpenAI API integrations, embeddings search, automated text synthesis, smart extraction tooling.',
        order_index: 6,
      },
      {
        id: 7,
        title: 'System Analysis & Design',
        icon_class: 'bi bi-diagram-2',
        short_description: 'Comprehensive architectural blueprints and system flow mapping.',
        full_description:
          'Evaluating business requirements to synthesize technical specifications, architecture diagrams, latency budgets, and security posture.',
        key_deliverables:
          'UML diagrams, data-flow architectures, failure-mode analysis, technology stack recommendation reports.',
        order_index: 7,
      },
      {
        id: 8,
        title: 'Software Consultancy',
        icon_class: 'bi bi-briefcase',
        short_description: 'Code audits, technical debt mitigation, and engineering mentorship.',
        full_description:
          'Advising engineering teams and stakeholders on refactoring legacy systems, adopting CI/CD, and scaling database performance.',
        key_deliverables:
          'Code quality reviews, security vulnerability assessments, performance audits, developer team workshops.',
        order_index: 8,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(project_categories)
    .values([
      { id: 1, name: 'Enterprise & Web Apps', slug: 'enterprise' },
      { id: 2, name: 'Backend & APIs', slug: 'backend' },
      { id: 3, name: 'AI & Data Systems', slug: 'ai-data' },
      { id: 4, name: 'Developer Tools', slug: 'dev-tools' },
    ])
    .onConflictDoNothing();

  await db
    .insert(projects)
    .values([
      {
        id: 1,
        title: 'ApexFleet - Logistics & Telemetry Orchestration Platform',
        category_id: 1,
        description:
          'Enterprise fleet telemetry and route planning platform built with Django, PostGIS, and modern reactive dashboards. Handles real-time vehicle dispatching, fuel consumption analytics, and driver scheduling.',
        technologies: 'Python, Django 5.0, PostgreSQL, PostGIS, Redis, WebSockets, Bootstrap 5, Chart.js',
        thumbnail_url:
          'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=800&q=80',
        status: 'Completed',
        commencement_date: '2024-01-15',
        completion_date: '2024-09-30',
        github_url: 'https://github.com/example/apexfleet-telemetry',
        live_url: 'https://demo.apexfleet.example.com',
        key_features:
          'Real-time GPS tracking over WebSockets, automated geofence event triggers, multi-tier RBAC for dispatchers and fleet managers, automated weekly PDF compliance reports.',
        is_featured: 1,
        order_index: 1,
        problem_statement:
          'Logistics fleets operating across multiple distribution hubs faced high latency in real-time GPS tracking, vehicle breakdown reporting, and fuel waste. Disjointed telematics resulted in reconciliation delays averaging 4.2 hours daily.',
        project_objectives:
          '1. Ingest GPS telematics at 10,000+ points/minute with sub-100ms latency.\n2. Provide dispatchers with real-time geospatial map rendering and geofence alerts.\n3. Automate route optimization reducing fuel expenditure by at least 15%.\n4. Produce automated PDF regulatory compliance and driver shift summaries.',
        proposed_solution:
          'A decoupled, distributed telemetry pipeline using Django Channels over WebSockets, PostGIS for geospatial indexing, Redis for hot-cache telemetry, and a reactive dashboard with real-time vector map rendering.',
        system_architecture:
          'Microservice-inspired architecture: Ingestion gateway -> Celery background processing queue -> Redis spatial cache -> PostgreSQL/PostGIS database -> WebSocket dispatch layer -> Reactive frontend dashboard.',
        database_design:
          'Normalized PostgreSQL schema utilizing PostGIS geometry types (ST_Point, ST_Polygon) for telemetry points and geofences. Partitioned telemetry_pings table by month with spatial GiST indexing.',
        implementation_process:
          'Phase 1: Domain-driven design of vehicle state transitions.\nPhase 2: High-throughput ingestion worker implementation using Python asyncio and Celery.\nPhase 3: Integration of PostGIS spatial queries.\nPhase 4: WebSocket dispatch interface and automated PDF report generator.',
        challenges_encountered:
          '1. High-frequency telemetry writes causing database lock contention.\n2. Disconnections in remote mobile areas creating out-of-order GPS points.\n3. Memory consumption spikes during geospatial bounding-box queries.',
        solutions_implemented:
          '1. Introduced Redis buffer queues with bulk batch inserts every 2 seconds.\n2. Implemented timestamp vector-clock reconciliation for delayed telemetry packets.\n3. Pre-computed vehicle cluster tiles to eliminate runtime spatial re-indexing.',
        project_outcomes:
          'Successfully deployed across 450 commercial freight vehicles. Achieved 99.94% ingestion uptime, slashed fuel consumption by 18.2%, and cut daily dispatch reconciliation time from 4.2 hours to 8 minutes.',
        future_improvements:
          'Integration of predictive machine learning models for early mechanical maintenance alerts and dynamic weather-aware routing.',
        screenshots_gallery: JSON.stringify([
          { url: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1200&q=80', caption: 'Real-time Telemetry Dispatch & Fleet Control Map' },
          { url: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1200&q=80', caption: 'Fuel Analytics & Geospatial Route Optimization Dashboard' },
          { url: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1200&q=80', caption: 'Automated Regulatory Compliance & Driver Shift Reports' },
        ]),
        is_draft: 0,
        view_count: 184,
        github_click_count: 42,
        live_demo_click_count: 68,
      },
      {
        id: 2,
        title: 'PayShield - Fraud Detection & Financial Gateway API',
        category_id: 2,
        description:
          'High-throughput financial transaction processing engine featuring rule-based fraud scoring, idempotent webhooks, and automated dispute management.',
        technologies: 'Python, Django REST Framework, PostgreSQL, Celery, Docker, PyTest',
        thumbnail_url:
          'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=800&q=80',
        status: 'Completed',
        commencement_date: '2023-05-10',
        completion_date: '2023-12-20',
        github_url: 'https://github.com/example/payshield-fraud-engine',
        live_url: 'https://payshield-api.example.com',
        key_features:
          'Sub-50ms fraud scoring algorithm, distributed token bucket rate-limiting, HMAC-SHA256 signature verification for inbound payment webhooks, PCI-DSS compliant data masking.',
        is_featured: 1,
        order_index: 2,
        problem_statement:
          'Online merchant aggregators were vulnerable to card testing botnets, synthetic identity fraud, and chargeback spikes, resulting in high merchant reserve penalties.',
        project_objectives:
          '1. Evaluate payment transaction risk scores in sub-50 milliseconds.\n2. Guarantee idempotency for all inbound transaction webhooks.\n3. Provide compliance-grade audit logging adhering to PCI-DSS standards.\n4. Implement sliding-window velocity checks without performance degradation.',
        proposed_solution:
          'Engineered an event-driven fraud scoring engine in Python and Django REST Framework using Redis sliding-window counters, token bucket rate limiters, and cryptographically verified HMAC webhook signatures.',
        system_architecture:
          'Inbound Payment API -> HMAC Signature Verifier -> Idempotency Cache (Redis) -> Rule Evaluation Engine -> PostgreSQL Persistence -> Webhook Dispatcher.',
        database_design:
          'ACID transactional ledger with unique transaction UUIDs, idempotency keys with TTL expiry, and encrypted card tokenization tables.',
        implementation_process:
          'Designed rule pipeline using OOP Chain-of-Responsibility pattern. Developed comprehensive test matrix with PyTest reaching 94% branch coverage.',
        challenges_encountered:
          'Distributed clock skew causing false positives in velocity rate limiting across multi-region server nodes.',
        solutions_implemented:
          'Utilized Redis centralized atomic Lua scripts for synchronized token bucket decrementing and velocity scoring.',
        project_outcomes:
          'Blocked over $1.8M in fraudulent transaction attempts in first quarter of deployment. Maintained p95 evaluation latency of 38ms.',
        future_improvements:
          'Introduction of unsupervised graph neural network (GNN) embeddings to detect coordinated credit card fraud rings.',
        screenshots_gallery: JSON.stringify([
          { url: 'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=1200&q=80', caption: 'PayShield Fraud Score Evaluation & Rule Engine Monitor' },
          { url: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=1200&q=80', caption: 'Real-time Transaction Velocity & Webhook Ledger' },
        ]),
        is_draft: 0,
        view_count: 215,
        github_click_count: 73,
        live_demo_click_count: 94,
      },
      {
        id: 3,
        title: 'DocuMind AI - Intelligent Knowledge Base & Semantic Search',
        category_id: 3,
        description:
          'Retrieval-Augmented Generation (RAG) platform for engineering teams to query unstructured technical documentation and code repositories using natural language.',
        technologies: 'Python, Gemini Pro SDK, Django, pgvector, React, Tailwind CSS',
        thumbnail_url:
          'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80',
        status: 'Ongoing',
        commencement_date: '2024-08-01',
        completion_date: null,
        github_url: 'https://github.com/example/documind-ai',
        live_url: 'https://documind.example.com',
        key_features:
          'Automated PDF & Markdown parsing, semantic chunking and vector storage, interactive citation-backed answers, multi-workspace access control.',
        is_featured: 1,
        order_index: 3,
        problem_statement:
          'Engineering teams at growing tech enterprises waste up to 25% of their working hours searching through siloed Confluence docs, GitHub READMEs, and technical specifications.',
        project_objectives:
          '1. Ingest multi-format documents (PDF, Markdown, OpenAPI specs).\n2. Chunk, embed, and store vector representations using pgvector.\n3. Provide interactive semantic Q&A with exact source citations and latency under 1.5s.',
        proposed_solution:
          'Developed a modern RAG system powered by Gemini Pro SDK, Django backend, pgvector similarity search, and a responsive TypeScript React UI.',
        system_architecture:
          'Document Parser -> Text Splitter & Chunking -> Vector Embedding -> pgvector Index -> Cosine Similarity Retrieval -> Gemini Context Grounding -> Streaming Response.',
        database_design:
          'Documents table linked to chunks table storing 768-dimensional vector embeddings with HNSW indexing for rapid cosine distance matching.',
        implementation_process:
          'Implemented recursive character splitting with overlap, integrated Gemini model for query expansion, and built streaming SSE chat endpoint.',
        challenges_encountered:
          'Hallucinations on complex proprietary API queries where documentation was sparse.',
        solutions_implemented:
          'Implemented strict citation grounding with confidence thresholding: if cosine similarity < 0.72, the model issues a safe fallback response.',
        project_outcomes:
          'Accelerated developer onboarding time by 40% across pilot teams with zero hallucinated API signatures.',
        future_improvements:
          'Multi-modal document indexing supporting architectural diagrams and database schema ERD images.',
        screenshots_gallery: JSON.stringify([
          { url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80', caption: 'DocuMind Semantic Knowledge Query Interface' },
          { url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80', caption: 'Citation Verification & Vector Embedding Graph' },
        ]),
        is_draft: 0,
        view_count: 280,
        github_click_count: 89,
        live_demo_click_count: 112,
      },
      {
        id: 4,
        title: 'OmniStore - Multi-Tenant E-Commerce Core & Inventory Engine',
        category_id: 1,
        description:
          'Scalable multi-tenant e-commerce engine with real-time stock reservations, dynamic discount calculation rules, and payment processor adapters.',
        technologies: 'Python, Django, PostgreSQL, Tailwind, Alpine.js, Stripe API',
        thumbnail_url:
          'https://images.unsplash.com/photo-1556742049-0a67e557224d?auto=format&fit=crop&w=800&q=80',
        status: 'Completed',
        commencement_date: '2023-01-10',
        completion_date: '2023-08-15',
        github_url: 'https://github.com/example/omnistore-core',
        live_url: 'https://omnistore-demo.example.com',
        key_features:
          'Isolated schema-based tenant tenancy, pessimistic locking for inventory checkout to prevent overselling, customizable storefront themes, automated invoice generation.',
        is_featured: 0,
        order_index: 4,
        is_draft: 0,
        view_count: 96,
        github_click_count: 24,
        live_demo_click_count: 35,
      },
      {
        id: 5,
        title: 'SchemaDiff - Database Migration Verification & Linting CLI',
        category_id: 4,
        description:
          'Open-source developer utility that analyzes Django migration dependency graphs, detects destructive column drops, and validates indexes before deployment.',
        technologies: 'Python, Click, AST Parser, SQLite, GitHub Actions',
        thumbnail_url:
          'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=800&q=80',
        status: 'Completed',
        commencement_date: '2023-09-01',
        completion_date: '2023-11-15',
        github_url: 'https://github.com/example/django-schemadiff',
        live_url: 'https://pypi.org/project/django-schemadiff/',
        key_features:
          'Static analysis of Django model alterations, automated backward compatibility checks, zero-dependency lightweight binary packaging, CLI exit code integration for CI.',
        is_featured: 0,
        order_index: 5,
        is_draft: 0,
        view_count: 74,
        github_click_count: 31,
        live_demo_click_count: 19,
      },
      {
        id: 6,
        title: 'HealthSync - Clinical EHR Integration & FHIR HL7 Connector',
        category_id: 2,
        description:
          'Healthcare interoperability service translating legacy hospital records into standardized FHIR JSON representations with HIPAA compliance auditing.',
        technologies: 'Python, Django, Redis, Celery, PostgreSQL, Docker',
        thumbnail_url:
          'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=800&q=80',
        status: 'Ongoing',
        commencement_date: '2024-06-15',
        completion_date: null,
        github_url: 'https://github.com/example/healthsync-fhir',
        live_url: null,
        key_features:
          'Bidirectional HL7 v2 to FHIR R4 transformation, encrypted at-rest audit log trail, strict role-based access for medical practitioners, retry dead-letter queues.',
        is_featured: 0,
        order_index: 6,
        is_draft: 0,
        view_count: 68,
        github_click_count: 18,
        live_demo_click_count: 0,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(cv_documents)
    .values([
      {
        id: 1,
        version_title: 'Software Engineer - Full Stack & Systems Architect',
        file_name: 'Cisse_Acquah_Senior_Software_Engineer_CV.pdf',
        file_size: '248 KB',
        is_active: 1,
        cv_track: 'software_engineer',
        notes:
          'Primary general public CV covering full-stack engineering, scalable Python/Django systems, and React interfaces.',
        summary_content:
          'Comprehensive resume of Cisse Acquah detailing 6+ years of professional engineering experience, education from Accra Technical University (ATU), technical stack competencies, and verified project accomplishments.',
        custom_highlights:
          'Full Stack Architecture, Python/Django Systems, PostgreSQL/SQLite Design, TypeScript/React Interfaces, Cloud Scalability',
        download_count: 0,
      },
      {
        id: 2,
        version_title: 'Python & Django Backend Specialist CV',
        file_name: 'Cisse_Acquah_Django_Backend_Specialist_CV.pdf',
        file_size: '262 KB',
        is_active: 0,
        cv_track: 'django_backend',
        notes: 'Tailored for Lead Backend, Django Architect, and Distributed Systems roles.',
        summary_content:
          'Senior Backend Software Engineer with deep expertise in Python 3.10+, Django 5.0, Django REST Framework, PostgreSQL optimization, and high-concurrency microservices.',
        custom_highlights:
          'Django MVT & DRF Architecture, PostgreSQL Schema Tuning, Celery Task Queues, Redis Caching, Idempotent Payment Pipelines',
        download_count: 0,
      },
      {
        id: 3,
        version_title: 'Data Science & Analytics Engineer CV',
        file_name: 'Cisse_Acquah_Data_Science_Analytics_CV.pdf',
        file_size: '255 KB',
        is_active: 0,
        cv_track: 'data_science',
        notes: 'Focused on ETL pipeline engineering, business intelligence, and telemetry analytics.',
        summary_content:
          'Data-driven Software Engineer with extensive experience in automated data pipelines, Pandas/NumPy processing, statistical modeling, and PostgreSQL/PostGIS spatial analytics.',
        custom_highlights:
          'ETL Automation, Pandas & NumPy, PostGIS Spatial Analytics, Data Visualization, Telemetry Ingestion Engines',
        download_count: 0,
      },
      {
        id: 4,
        version_title: 'AI & Machine Learning Systems Architect CV',
        file_name: 'Cisse_Acquah_AI_ML_Systems_CV.pdf',
        file_size: '270 KB',
        is_active: 0,
        cv_track: 'ai_ml',
        notes: 'Designed for AI Engineering, LLM Integration, and RAG Architecture positions.',
        summary_content:
          'Software Engineer specializing in modern AI integrations, Gemini API, Retrieval-Augmented Generation (RAG) pipelines, vector databases (pgvector), and semantic search solutions.',
        custom_highlights:
          'Gemini API & LLM SDK, RAG Architecture, Vector Databases (pgvector), Prompt Engineering, Semantic Search Systems',
        download_count: 0,
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(social_media)
    .values([
      { id: 1, platform_name: 'GitHub', profile_url: 'https://github.com/acquah-cisse', icon_class: 'bi bi-github', is_active: 1, order_index: 1 },
      { id: 2, platform_name: 'LinkedIn', profile_url: 'https://linkedin.com/in/cisse-acquah', icon_class: 'bi bi-linkedin', is_active: 1, order_index: 2 },
      { id: 3, platform_name: 'WhatsApp', profile_url: 'https://wa.me/233244762558', icon_class: 'bi bi-whatsapp', is_active: 1, order_index: 3 },
      { id: 4, platform_name: 'Email', profile_url: 'mailto:acquah.cisse1980@gmail.com', icon_class: 'bi bi-envelope-at-fill', is_active: 1, order_index: 4 },
      { id: 5, platform_name: 'Twitter/X', profile_url: 'https://x.com/cisse_dev', icon_class: 'bi bi-twitter-x', is_active: 1, order_index: 5 },
    ])
    .onConflictDoNothing();

  await db.insert(activity_logs).values([
    {
      action_type: 'System',
      description: 'Portfolio PostgreSQL database initialized with enterprise models, projects, and skills.',
    },
    {
      action_type: 'Security',
      description: 'Google Sign-In admin protection and employer CV verification workflow enabled.',
    },
  ]);

  // Synchronize serial sequences after explicit ID inserts
  const tablesWithSerial = [
    'profile',
    'education',
    'work_experience',
    'skill_categories',
    'skills',
    'services',
    'project_categories',
    'projects',
    'cv_documents',
    'social_media',
    'activity_logs',
  ];
  for (const tbl of tablesWithSerial) {
    await resetSerialSequence(tbl);
  }
}

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedIfEmpty().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}
