3. Intended Audience
The certification is intended for mid- to senior-level technical professionals who design, build, and
deliver production-grade AI solutions using large language models, particularly Claude. This audience
primarily includes solution architects, AI/ML engineers, technical leads, and senior software engineers
who operate at the intersection of business requirements and technical implementation.
These professionals translate business problems into scalable AI-driven solutions, including model
selection, prompt engineering, orchestration of tools and agents, context management, and ensuring
system safety, compliance, and governance. They are often involved in stakeholder engagement,
advising clients or internal teams, and leading architectural decisions, including discussions of
security, legal, and executive considerations. Candidates typically work across industries such as
financial services, healthcare, retail, technology, education, and government.
This certification is not intended for entry-level developers, casual users of Claude-based applications,
or individuals without experience designing end-to-end AI systems. It also excludes roles that are
purely non-technical or limited to isolated tasks such as prompt writing without broader system
design responsibility.

4. Minimally Qualified Candidate Profile
The exam is targeted at the minimally qualified candidate (MQC): an experienced practitioner who
combines an engineering mindset with practical, real-world experience deploying AI solutions. The
MQC designs, implements, and governs Claude-powered AI solutions within production environments,
translating business requirements into scalable, secure, and reliable architectures.
The MQC demonstrates the ability to design end-to-end AI systems, including prompt and context
engineering, retrieval-augmented generation (RAG), API integration, orchestration, and evaluation
frameworks, and understand trade-offs related to cost, latency, performance, safety, and
maintainability.

Recommended experience
• A foundation in software engineering best practices (modular design, separation of concerns,
  scalability)
• 3+ years of experience in systems architecture or platform engineering
• 6+ months of hands-on experience with Claude or comparable LLM-based systems in production
• Experience delivering end-to-end systems from discovery through deployment and
  operationalization

Prerequisites: There are no mandatory prerequisites or courses required to sit this exam. The
experience above is recommended, not required. The credential is awarded based on exam
performance alone.

5. Exam Details at a Glance
Credential                    Claude Certified Architect – Professional

Exam code                     CCAR-P

Number of items               63

Item format                   Multiple-choice and multiple-response items; each item states how many
                              responses to select

Time limit                    120 minutes

Delivery                      Proctored: online proctored and/or test center, per program policy

Passing score                 Scaled score of 720 on a scale of 100–1,000

Exam fee                      $175 USD

Validity period               12 months from the date the credential is awarded

Result reporting              Pass/fail with scaled score (100–1,000), plus percent-correct by domain on
                              the score report

6. Exam Content Outline (Blueprint)
The exam blueprint defines the content domains measured and the approximate weight of each
domain on the exam. Weights reflect the relative importance of each domain to competent
performance as determined through the job task analysis. The percentages indicate the approximate
proportion of scored items drawn from each domain.

Domain         Content Domain                                                                     Weight

1              Solution Design & Architecture                                                        17%

2              Claude Models, Prompting & Context Engineering                                        13%

3              Integration                                                                          19%

4              Evaluation, Testing & Optimization                                                   16%

5              Governance, Safety & Risk Management                                                 14%

6              Stakeholder Communication & Lifecycle Management                                     14%

7              Developer Productivity & Operational Enablement                                       7%

| Total        100%

Detailed objectives by domain
Each domain below lists the tasks a candidate is expected to perform. Exam items are written against
these objectives.

Domain 1: Solution Design & Architecture (17%)
• Translate business problems into Claude-based AI solutions
• Design end-to-end architectures (input → processing → output → feedback loops)
• Select appropriate architectural patterns (workflow, agentic, augmented LLM)
• Design multi-agent systems and orchestration strategies
• Apply decomposition techniques for complex problem solving
• Align solutions to business value pillars (efficiency, transformation, productivity, cost, performance
  SLAs)

Domain 2: Claude Models, Prompting & Context Engineering (13%)
• Select appropriate Claude models based on trade-offs
• Design system prompts, templates, and guardrails
• Apply prompt engineering techniques (zero-shot, few-shot, chain-of-thought)
• Optimize context windows and manage token usage
• Implement prompt reuse strategies (caching, modular prompts, Skills)

Domain 3: Integration (19%)
• Evaluate tool/agent configuration for capability bloat
• Analyze authentication and authorization requirements to identify security gaps
• Evaluate accuracy-latency trade-offs and justify configuration decisions
• Analyze observability challenges and select monitoring strategies at scale
• Design a RAG pipeline with appropriate chunking and indexing strategies
• Apply retrieval strategies matched to data shape and query pattern
• Evaluate connection protocols and select the appropriate integration mechanism (MCP, API/CLI,
  agent-to-agent)
• Evaluate progressive discovery vs. monolithic context strategy

Domain 4: Evaluation, Testing & Optimization (16%)
• Define evaluation metrics (accuracy, latency, cost, safety, security)
• Design evaluation datasets and test frameworks using mixed methodologies
• Conduct A/B testing and iterative improvements
• Diagnose system issues (prompt failure, hallucinations, model mismatch)
• Optimize token usage, latency, and cost-performance trade-offs
• Monitor system performance using logging and observability tools

Domain 5: Governance, Safety & Risk Management (14%)
• Implement guardrails and safety controls
• Identify risks, limitations, and failure modes of LLM systems
• Apply human-in-the-loop validation strategies
• Ensure compliance with regulations (e.g., GDPR, HIPAA, FedRAMP)
• Address ethical AI considerations (bias, fairness, transparency)

Domain 6: Stakeholder Communication & Lifecycle Management (14%)
• Conduct structured discovery and requirement gathering
• Communicate architectural decisions and trade-offs
• Manage stakeholder feedback loops and expectation alignment (including SLAs)
• Document architectures and provide implementation guidance
• Support lifecycle phases (discovery, design, handoff, monitoring, iteration)

Domain 7: Developer Productivity & Operational Enablement (7%)
• Configure Claude tools and environments for teams (e.g., Claude Code)
• Improve developer workflows using AI-assisted tooling
• Support debugging and operational issue resolution

7. How to Prepare
There is no single required course. Anthropic does not guarantee that any particular resource ensures
a passing result. Candidates are encouraged to combine hands-on experience with the resources
below:
• Study the exam blueprint in Section 6 and self-assess against each objective
• Review official Anthropic documentation for the Claude API, models, prompt engineering, MCP, and
  Skills
• Build and operate at least one end-to-end Claude solution, including RAG, evaluation, and
  observability
• Practice architectural decision-making: model selection, integration protocols, and security trade-
  offs
• Complete the sample questions in Section 8 to familiarize yourself with item style

8. Sample Questions
These illustrative items show the style and cognitive level of the exam. They are not drawn from the
live item bank. Correct answers and rationale appear after the questions.

Sample 1 · Domain 3 — Integration
A team exposes a customer-support agent that can read tickets, draft replies, issue refunds, and
delete user accounts. Support staff only ever need to read tickets and draft replies. Applying least-
privilege principles, which change best reduces risk?
A. Add logging to the refund and delete tools so misuse can be audited later.
B. Remove the refund and delete tools from the agent's configuration entirely.
C. Keep all tools but add a confirmation prompt before refunds and deletions.
D. Replace the agent with a larger model that follows instructions more reliably.

Sample 2 · Domain 2 — Models, Prompting & Context
An application sends the same 8,000-token system prompt and policy document on every request,
followed by a short, varying user message. Latency and cost are both concerns. Which optimization
most directly addresses both?
A. Truncate the policy document to the first 1,000 tokens.
B. Switch to the smallest available model regardless of task fit.
C. Place the static system prompt and policy before the dynamic content and enable prompt caching.
D. Move the policy document into a few-shot example block.

Sample 3 · Domain 4 — Evaluation & Optimization
A RAG system suddenly returns confident but incorrect answers after a document refresh, while
latency and model version are unchanged. What is the most likely first place to investigate?
A. The model weights have silently changed.
B. The retrieval/indexing step is returning irrelevant or stale chunks.
C. The temperature setting is too low.
D. The context window has shrunk.

Answer key and rationale
Sample 1: B. Least privilege means removing capabilities the role does not require, eliminating the
attack surface rather than monitoring or guarding it. Logging (A) and confirmations (C) are
detective/compensating controls, not removal of unnecessary privilege; model size (D) is unrelated to
authorization scope.
Sample 2: C. Ordering stable content first and enabling prompt caching lets repeated prefixes be
reused, reducing both time-to-first-token and per-request cost without discarding required context.
Truncation (A) loses needed policy; downsizing blindly (B) risks quality; relocating to few-shot (D)
does not create a cacheable, reusable prefix.
Sample 3: B. Confident-but-wrong answers following a document refresh, with model and latency
unchanged, point to retrieval feeding the model poor context, for example a broken re-index or
mismatched embeddings. The other options would not be triggered specifically by a document
refresh.
