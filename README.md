# EVO — Adaptive Learning Intelligence

**Learn. Evolve. Become.**

EVO is a student-first AI learning platform designed to understand where a learner is today, where they want to go, and how they can get there.

## Try the learning loop in one minute

1. Choose **Try demo** and enter **Python** in Agent.
2. Pick **8**. EVO explains why printing a value differs from returning it, then recommends a small experiment.
3. Enter **Python** again and choose **None**. Compare the suggested boundary tests with the earlier exercise.
4. Save the plan, open the roadmap and complete a task. Reload to check that your progress survives.
5. Try **SQL in 15 minutes** for a single focused exercise.

The study agent offers eight built-in lessons with worked examples and two checks each. Choose Topics for Python functions or loops, SQL COUNT or LEFT JOIN, JavaScript arrays, algebra, photosynthesis or average speed. You can type an option, use A/B/C or tap an answer. Try “hint” or “another question”. Other subjects get a self-study plan. On compatible browsers, the on-device tutor can answer open-ended questions. EVO checks for an available browser model first. With WebGPU, students can opt in to a separate Qwen 2.5 1.5B download via WebLLM. Model files are large and require network access. Chat responses follow the same history settings as guided practice. Verify generated answers against course material.

## Study your own material

1. Open the paperclip in Agent or choose **Workspace → Study → Materials**. Paste text or import a PDF, text file or photo. EVO extracts text locally, including English OCR for images and image-only PDF pages. Review the result before saving. Handwriting and mathematical notation can require manual correction. Imports are limited to 20 MB, the first 30 PDF pages and 50,000 characters.
2. Try a sentence or a custom card such as `Capital of Japan? :: Tokyo`. Start a practice set. EVO uses word completion and exact answers, ignoring case, extra spaces and terminal punctuation. It generates up to 120 cards and selects up to ten at a time. Missed answers return after ten minutes. Correct answers are due after two days, then seven. Changes to a note’s source reset its results.
3. Choose saved notes in Agent to retrieve matching passages and page numbers without AI. The optional tutor can use excerpts. Deleting a note leaves earlier chat replies in history.
4. Open **Syllabus**, enter the exam date and list one topic per line. Preview the dates before saving. Study sessions and the exam appear in the library. The workspace shows the next three pending dates.
5. Demo library entries stay in this browser. Signed-in students sync saved texts, dates and quiz results separately from chat history. Use **Refresh library** to retrieve newer edits. Library data is excluded from workspace JSON exports. Unsynced account chats survive page navigation within EVO until reload or sign-out.

Apply the student library migration after the history migration. The library uses a private table and a revision check. The transaction in `backend/tests/library_rollback.sql` verifies account isolation, conflict handling and workspace reset with temporary test records.

The web client uses Supabase Auth and the authenticated `evo_workspace` PostgreSQL function. A profile goal and new steps commit together. The FastAPI implementation is separate. See backend/migrations for the workspace function and row policies.

Password recovery uses the Supabase Auth SDK with PKCE. Allow the deployed /EVO/ callback with the recover=1 query in Supabase. Test with a designated account in the same browser that requested the link. Before release, confirm email delivery, expiry, and sign-in with the updated password.

Run `node --test tests/*.mjs` and `npm run build` in frontend with Node 24. For the transaction test, install the backend requirements and aiosqlite, then run `python -m unittest discover -s tests` in backend.

## Why EVO?

Access to information is not enough. Learners also need to understand their current abilities, identify gaps, choose meaningful goals, and decide what to do next. A static curriculum or a single AI-generated answer cannot fully address this evolving journey.

EVO aims to bridge the gap between a learner's current knowledge and desired capabilities through continuous, evidence-based personalization.

Its purpose is not to replace teachers or independent thinking, but to help learners become more capable and autonomous.

## Who EVO is for

- School students learning foundational concepts.
- College students developing academic and professional skills.
- Competitive examination aspirants preparing for specific goals.
- Independent learners exploring new subjects and skills.

One intelligence architecture supports different learning journeys without imposing a single curriculum.

## Core intelligence loop

| Stage | Responsibility |
| --- | --- |
| Understand | Gather educational context, interests, goals, preferences and constraints. |
| Analyse | Identify current competencies, prerequisites, knowledge gaps and uncertainty. |
| Process | Generate possible learning paths and candidate next actions. |
| Evaluate | Compare options for relevance, readiness, difficulty and feasibility. |
| Execute | Deliver lessons, practice, assessments or approved learning-plan updates. |
| Adapt | Evaluate outcomes, update learner knowledge and revise future decisions. |

The loop repeats as new evidence becomes available. Students can review, correct or override recommendations.

## Student intelligence model

EVO maintains a dynamic learner profile rather than relying solely on conversation history.

- Educational background and current learning level.
- Demonstrated knowledge and competencies.
- Strengths, gaps and prerequisite relationships.
- Short-term intent, long-term goals and interests.
- Available time, resources and learning preferences.
- Assessment evidence, progress and confidence in competency estimates.

Self-reported knowledge and demonstrated understanding are distinguished. Missing evidence is treated as uncertainty, not failure. Learning preferences are flexible, not fixed learning-style labels.

## Intelligence engines

| Engine | Responsibility |
| --- | --- |
| Student Intelligence Engine | Maintain the structured, evolving learner model. |
| Analytical Engine | Diagnose knowledge gaps and assess readiness using available evidence. |
| Reasoning & Planning Engine | Generate and compare goal-oriented learning paths. |
| Evaluation Engine | Assess candidate actions and learning outcomes against explicit criteria. |
| Execution Engine | Coordinate tutoring, practice, retrieval and permitted learning actions. |
| Adaptive Learning Engine | Use feedback to adjust explanations, difficulty and future plans. |
| Memory Engine | Store and retrieve relevant, permission-scoped learning context. |

The LLM supports reasoning and language generation; EVO owns its learner state, competency models, evaluation policies and workflows. Model providers should be replaceable without losing learning history.

## Core capabilities

- **Adaptive AI Mentor:** Context-aware explanations, concept clarification and guided practice.
- **Personalized Roadmaps:** Goal-driven paths with prerequisites and adjustable milestones.
- **Knowledge Assessment:** Initial and ongoing assessments, quizzes and demonstrated skill evaluation.
- **Learning Intelligence:** Progress, retention, readiness and knowledge-gap insights.
- **Learning Memory:** Persistent, relevant context across learning sessions.
- **Career & Project Guidance:** Optional, age-appropriate skill, project and career exploration.
- **Next-action recommendations:** Explain why a particular step is useful and offer alternatives.

## Memory architecture

| Memory | Purpose |
| --- | --- |
| Profile | Educational context and preferences |
| Knowledge | Competencies, evidence and knowledge gaps |
| Learning | Topics studied and activities completed |
| Progress | Assessment outcomes and milestones |
| Interaction | Relevant conversation context |
| Goal | Learning objectives and changing priorities |

Memory should support correction, deletion, data minimization and access isolation. Structured records are the source of truth; semantic retrieval supplements them.

## High-level architecture

```mermaid
flowchart TD
    UI[React Student Workspace] --> API[FastAPI / Authentication]
    API --> O[Agent Orchestrator]
    O --> S[Student Intelligence]
    S --> A[Analysis]
    A --> P[Reasoning and Planning]
    P --> E[Evaluation]
    E --> X[Execution]
    X --> F[Outcome Feedback and Adaptation]
    F --> S
    S <--> M[Memory Engine]
    M <--> DB[(PostgreSQL + pgvector)]
    X --> T[Tool Registry / RAG / LLM Providers]
    X --> UI
```

The architecture describes the intended system, not an implemented runtime. Engines can initially be modules within a single backend rather than separate services.

## Example learning journey

A learner wants to study machine learning and already knows Java but has limited Python experience.

1. EVO asks about goals and assesses relevant prerequisites.
2. It identifies transferable programming knowledge and areas requiring practice.
3. It proposes a Python and mathematics learning path with manageable milestones.
4. It evaluates the path against the learner's available time and readiness.
5. It delivers explanations and practice, then checks understanding.
6. It revises the next step based on demonstrated progress, uncertainty and student feedback.

The learner remains in control of the goal and can change or reject the plan.

## Product principles

- Student-first, not chatbot-first.
- Evidence-based personalization, not unsupported predictions.
- Explainable recommendations and meaningful learner control.
- Learning independence over AI dependence.
- Minimal, accessible, distraction-free experience.
- Privacy by design, age-appropriate safeguards and scoped permissions.
- No high-stakes academic or career decisions made autonomously.
- Treat retrieved documents and tool outputs as untrusted data; validate tool actions and require approval for consequential changes.

## Planned technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, Lucide React |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy, AsyncIO |
| Storage | PostgreSQL, pgvector, file storage; Redis planned |
| AI | Ollama, Gemma, LLM APIs, embeddings, RAG |
| Orchestration | Custom agent orchestration, LangGraph where useful |
| Deployment | Git, GitHub, Docker, GitHub Actions, cloud deployment |

Start with a modular monolith and introduce additional infrastructure only when justified.

## Development roadmap

### Phase 1 — Foundation
- [ ] Project architecture and Python foundations.
- [ ] FastAPI backend, database integration and authentication.
- [ ] Student data permissions and basic frontend shell.

### Phase 2 — Student Intelligence
- [ ] Onboarding, learner profiles and goal management.
- [ ] Initial knowledge assessment and competency mapping.
- [ ] Evidence-backed learner state and initial memory.

### Phase 3 — AI Mentor
- [ ] Model integration and bounded agent orchestration.
- [ ] Persistent chat, streaming and tool calling.
- [ ] Context-aware tutoring and guided practice.

### Phase 4 — Adaptive Learning
- [ ] Planning and next-action recommendation logic.
- [ ] Personalized roadmaps and progress tracking.
- [ ] Outcome evaluation, knowledge-gap analysis and adaptation.

### Phase 5 — Advanced Intelligence
- [ ] Long-term memory, RAG and vector retrieval.
- [ ] Knowledge graph and advanced agent workflows where justified.
- [ ] Evaluate recommendation quality and learning outcomes.

### Phase 6 — Production
- [ ] Testing, accessibility, optimization and security review.
- [ ] Docker, deployment, monitoring and operational safeguards.

## Relationship with SAGE

SAGE is a general-purpose personal AI operating system. EVO is an independent, specialized learning intelligence platform.

Both may share model integrations and reusable backend infrastructure, while retaining separate product experiences, learner memory and permissions.

## Project status

EVO is in beta. The web app uses Supabase for accounts, learning tasks and optional conversation history. Real email recovery, native on-device model performance and physical Android release testing remain release checks.

### Review and continuity

Type **review** in Planner. An incorrect answer schedules another attempt in ten minutes. A correct answer schedules a follow-up in two days, or seven days after consecutive correct answers. These are practice intervals, not mastery estimates. Removing a conversation removes its review evidence.

Signed-in learners can enable **Sync chats across devices** in Agent history. This uploads the current chats and future messages, including tutor answers. History refreshes on opening Agent. A revision check rejects stale writes. Deleting synced history disables sync and leaves saved tasks intact. The account history limit is 100 conversations or 1 MiB of serialized JSON. Demo chat history stays in the current browser.

**Ask on device** appears only when the browser reports a ready LanguageModel. It uses up to three prior turns and cannot edit tasks. The planner works independently without that model. Generated explanations need verification.

Use Profile → Manage context to export profile, goal, task and activity data. Restore a JSON export in local mode. Chat messages and credentials are excluded.

Apply backend/migrations/20261226_history.sql after the workspace migration. The history RPC runs as the authenticated caller with row-level policies. The local fallback screen records the time of a rendering failure in session storage. There is no external telemetry.

## Long-term vision

Build an intelligence system that evolves alongside every learner, turning knowledge into understanding, understanding into capability, and capability into independent progress.

**EVO — Intelligence that evolves with you.**
