2. Purpose and Value of the Credential
The primary purpose of the Claude Certified Architect – Professional certification is to provide an
independent assessment of the advanced knowledge, skills, and abilities required to design,
implement, and govern Claude-powered AI solutions in production environments competently.
Earning the credential signals to employers, clients, and teams that the holder can translate business
requirements into scalable, secure, and reliable architectures using the Claude ecosystem and
broader generative AI tooling: selecting models, deployment surfaces, and architectural patterns;
engineering prompts and context; integrating Claude with enterprise systems; evaluating and
monitoring solution quality; and governing safety, compliance, and risk across the lifecycle of the
system.

Candidates who earn the credential can demonstrate that they are able to effectively apply
knowledge in the following areas:

• Designing end-to-end enterprise Claude architectures, including reference architectures,
  integration patterns, and feasibility scoping under regulatory, security, and cost constraints, and
  leading design decisions through to deployment

• Selecting appropriate models, architectures, deployment surfaces, and API patterns for specific
  use cases

• Implementing prompt engineering and context strategies to guide model behavior

• Integrating Claude into production systems using APIs, orchestration tools, and data pipelines

• Applying evaluation, monitoring, and observability practices to ensure solution quality

• Incorporating security, compliance, and governance considerations into system design

• Collaborating with cross-functional stakeholders and communicating architectural decisions
  effectively

3. Intended Audience
The certification is intended for mid- to senior-level technical professionals who design, build, and
deliver production-grade AI solutions using Claude. This audience primarily comprises solution
architects, AI/ML engineers, technical leads, and senior software engineers who operate at the
intersection of business requirements and technical implementation. Candidates typically have three
or more years of experience in systems architecture or platform engineering, at least six months of
hands-on experience working with Claude in production environments, and a strong foundation in
software engineering practice such as modular design, separation of concerns, and scalability
considerations.

Professional candidates own, or significantly contribute to, the full lifecycle of Claude-powered
systems, from initial discovery through deployment and operationalization. They are accountable for
translating business problems into scalable AI-driven solutions, including model selection, prompt
engineering, orchestration of tools and agents, context management, and ensuring system safety
against potential attacks, compliance, and governance. They lead architectural decisions, advise
clients or internal teams, and engage security, legal, and executive stakeholders in discussions of
attack surfaces and risk. Their work also involves debugging complex systems, analyzing logs,
reviewing technical artifacts such as code and architecture diagrams, and guiding implementation
teams through production deployment. They typically work across industries such as financial
services, healthcare, retail, technology, education, and government.

The intended candidate works daily with the Claude Developer Platform, Agent Skills, Claude Code
and the Claude Agent SDK, the Model Context Protocol, and Claude Managed Agents, and
understands how the Anthropic API differs from the Amazon Bedrock, Google Vertex AI, and
Microsoft Foundry deployment surfaces. They are at home in production cloud environments,
regulated enterprises with data residency and audit obligations, multi-tenant SaaS architectures, and
CI/CD pipelines, and they are comfortable with retrieval infrastructure, observability and evaluation
tooling, and enterprise identity and secrets management.

4. Exam Details at a Glance
Credential               Claude Certified Architect – Professional

Exam code                CCAR-P

Number of items          70, of which 60 are scored and 10 are unscored items. Unscored items are not
identified and do not affect your score.

Item format              Scenario-based multiple-choice items; each item states how many responses
to select

Time limit               120 minutes

Delivery                 Proctored: online proctored and/or test center, per program policy

Prerequisites            None. The Claude Certified Architect – Foundations certification is
recommended, but not required, preparation. The credential is awarded based
on exam performance alone.

Passing score            Scaled score of 720 on a scale of 100–1,000

Exam fee                 $175 USD

Validity period          12 months from the date the credential is awarded

Result reporting         Pass/fail with scaled score (100–1,000), plus percent-correct by domain on the
score report

5. Exam Content Outline (Blueprint)
The exam blueprint defines the content domains and skills measured and the approximate weight of
each domain on the exam. Weights reflect the relative importance of each domain to competent
performance as determined through the job task analysis and content validation surveys. The
percentages indicate the approximate proportion of scored items drawn from each domain.

Domain     Content Domain                                                                       Weight

1          Solution Design and Architecture                                                        18%

2          Claude Models, Prompting, and Context Engineering                                       13%

3          Integration                                                                             21%

4          Evaluation, Testing, and Optimization                                                   17%

5          Governance, Safety, and Risk Management                                                 16%

6          Stakeholder Communication and Lifecycle Management                                       7%

7          Developer Productivity and Operational Enablement                                       8%

Total                                                                                            100%

Detailed objectives by domain

Each domain below lists the skills against which exam items are written. Skill descriptions summarize
the knowledge and competencies measured.

Domain 1: Solution Design and Architecture (18%)

Task Delegation Between Claude and Humans

Determining which components of a described business process should be delegated to Claude,
retained by humans, or handled collaboratively, and justifying each assignment against reversibility,
stakes, and accountability.

End-to-End Architecture Evaluation

Evaluating whether a proposed end-to-end architecture (input, processing, output, feedback)
satisfies stated scalability, maintainability, and access-control requirements, and identifying the
component that fails first under a specified load or trust condition.

Architectural Pattern Selection

Selecting among workflow, agentic, augmented-LLM, and Skills-based architectural patterns for a
use case with stated reuse, governance, and risk-profile constraints, and justifying the delegation
boundary the selected pattern establishes.

Orchestrator and Subagent Decomposition

Evaluating a proposed orchestrator/subagent decomposition for a multi-step workload against stated
observability and error-recovery requirements, and identifying where task boundaries, control flow,
or result synthesis will fail.

Value-Based Architectural Decisions

Selecting the architectural option that maximizes measurable business outcome under a stated cost
or SLA ceiling, weighing competing feature proposals against stated business value pillars such as
efficiency, transformation, productivity, solution cost, and performance SLAs.

Deployment Surface and Agent Runtime Selection

Selecting a deployment surface (Anthropic API, Amazon Bedrock, Google Vertex AI, Microsoft
Foundry) and an agent runtime (Messages API loop, self-hosted Agent SDK or headless Claude
Code, Claude Managed Agents) under data residency, compliance, model-availability, and
operational-ownership constraints, and justifying the trade-offs the selection imposes on latency,
feature availability, hosting, session state, sandboxing, and data custody.

Domain 2: Claude Models, Prompting, and Context Engineering (13%)

Model Tier Selection

Selecting the Claude model tier that satisfies all binding latency, cost, and quality constraints for a
stated workload profile, and identifying why each rejected alternative fails.

System Prompt Diagnosis and Revision

Diagnosing the underspecification in a system prompt that produces degraded or inconsistent
output, and selecting the revision that constrains scope, format, and behavior without over-
constraining legitimate variation.

Prompting Technique Selection

Applying the prompting technique (zero-shot, few-shot, prompted reasoning versus native thinking,
structured output) that addresses an observed failure pattern for a task of stated complexity without
unnecessary token cost.

Context Composition and Token Economics

Analyzing context composition and caching behavior against a token budget and a defined call
volume to determine where token consumption can be reduced without loss of task-relevant
information.

Cache Breakpoints and Reusable Packaging

Applying cache breakpoints and modular or Skill-based packaging to a repeated prompt sequence so
that stable content precedes dynamic content and reuse is maximized across the stated call pattern.

Reasoning Effort and Context Lifecycle

Allocating reasoning effort and selecting a context lifecycle strategy (context editing, memory tool,
compaction) that sustains task performance across the stated session length for a long-running
agent workload with stated latency and accuracy requirements.

Domain 3: Integration (21%)

Least-Privilege Tool Configuration

Evaluating an agent or subagent tool configuration against least-privilege and minimal-footprint
principles, and determining which tool connections to remove, scope down, or replace with a
context-efficient access pattern.

Authentication and Authorization Posture

Analyzing the authentication and authorization posture of an integration design to identify credential
exposure and privilege escalation risks, and specifying the mitigation for each.

Relieving the Binding Performance Constraint

Evaluating candidate configuration changes (retrieval depth, model tier, caching, call pattern) for a
system whose dominant constraint is accuracy or latency, and selecting the change that relieves the
binding constraint at least cost to the other.

Instrumentation and Monitoring Gaps

Analyzing the instrumentation gap in a scaled agentic architecture where a described failure went
undetected, and selecting the monitoring strategy that would have surfaced it.

Retrieval Architecture Selection

Selecting among retrieval architectures (pre-built RAG pipeline, agentic search with tools, full-corpus
context) based on corpus characteristics, query pattern, and latency and cost limits, and, when
indexing is chosen, specifying the contextual-retrieval and fallback configuration that maximizes
retrieval quality within those limits.

Connection Mechanism Selection

Evaluating MCP, direct API/CLI, and agent-to-agent handoff against scenario constraints on latency,
security, and statefulness, and selecting the connection mechanism the constraints favor.

Progressive Discovery vs. Monolithic Context Loading

Evaluating progressive discovery against loading everything into context up front for a task with
stated context demands and latency tolerance, and selecting the strategy whose context economics
fit the workload.

Production Reliability Controls

Analyzing the failure pattern in error traces or throughput data from a production integration, and
specifying the reliability control (rate-limit handling, retry and backoff, idempotency for side-effecting
tools, or fallback routing) that addresses it without introducing duplicate effects.

Domain 4: Evaluation, Testing, and Optimization (17%)

Evaluation Coverage Gaps

Analyzing an existing evaluation suite after a failure reached production to determine which metric
dimension (accuracy, groundedness, latency, cost, safety, security) or grading target was missing,
and specifying the metric that would have detected the failure pre-release.

Deriving Evaluations from Business Processes

Determining which portion of a business process constitutes a valid evaluation for a decision it must
support (model change, prompt change, release gate), deriving the success criterion from the
business outcome, and selecting the test-methodology mix that covers the deployed distribution.

LLM-as-Judge Design and Bias

Evaluating the design of an LLM-as-judge or rubric-based evaluation whose results are inconsistent
with human review, and selecting the correction that addresses the responsible bias (position,
verbosity, self-preference, judge drift).

Experimental Design for Configuration Comparison

Applying an experimental design that, within a stated sample and cost budget, yields an interpretable
comparison of two candidate prompt or model configurations, including the number of trials per case
needed to separate the configuration effect from run-to-run variance.

Root-Cause Isolation from Logs and Traces

Isolating the root cause of a failing Claude system from its logs or traces among prompt failure,
retrieval failure, hallucination, tool or subagent error, and model mismatch, and specifying the
corrective action.

Cost and Latency Optimization

Analyzing cost and latency telemetry, including cache hit rates, to determine where spend or latency
is concentrated, and specifying the optimization that reduces it without violating the stated quality
floor.

Model Version Migration
Evaluating migration readiness from a model deprecation timeline and regression results for a
candidate version, and selecting the response (pin, re-tune prompts, re-baseline evaluations, or
defer) that manages behavioral drift within the timeline.

Domain 5: Governance, Safety, and Risk Management (16%)

Guardrail Placement

Analyzing guardrail placement in a system design against a described misuse path, and selecting the
control that closes the path without degrading a stated legitimate use case.

Prompt Injection Surface and Controls

Analyzing the injection surface of an architecture whose model context includes retrieved
documents, tool results, MCP server responses, or third-party Skills, and specifying the controls that
prevent untrusted content from being treated as instruction.

Risk Assessment and Ranking

Analyzing a proposed deployment for risk categories (attack surface, failure modes, token and quota
exhaustion, dependency and supply-chain risk) and ranking them by exposure.

Human-in-the-Loop Checkpoints

Analyzing where human-in-the-loop checkpoints must sit in an agentic workflow containing
irreversible or high-stakes actions, and specifying gates that pause execution without stalling
acceptable-risk paths.

Architectural Controls for Compliance Obligations
Evaluating candidate architectural controls (data residency and deployment surface, retention and
zero-data-retention configuration, PII detection and redaction, audit logging, tenant isolation) against
a stated compliance obligation, and selecting the control set that evidences the obligation.

Bias Source Identification and Mitigation

Evaluating the evidence for bias when outputs or a dataset show disparate results across groups, and
selecting the mitigation appropriate to its source, distinguishing data bias from prompt-framing and
evaluation-design bias.

Domain 6: Stakeholder Communication and Lifecycle Management (7%)

Unsupportable Commitments in Requirements and SLAs

Identifying a commitment in discovery notes or a draft SLA that the proposed Claude architecture
cannot meet, and specifying the requirement clarification or architectural change that resolves it.

Architecture Decision Records

Evaluating a draft architecture decision record against a stakeholder constraint it fails to address, and
selecting the revision that makes the trade-off and its residual risk explicit without overstating
certainty about model behavior.

Operational Handoff Completeness

Identifying the missing assumption, dependency, or runbook element in a handoff package that
would block the team receiving a Claude system entering operation, and specifying the
documentation that closes the gap.

Domain 7: Developer Productivity and Operational Enablement (8%)

Packaging and Distributing Claude Code Workflows

Evaluating how to package and distribute a Claude Code workflow proven on one team across an
organization, including plugin contents (skills, hooks, subagents, commands, MCP configuration),
marketplace, and managed settings, and deciding which controls are enforced centrally versus left to
teams so the workflow stays safe when it runs unattended.

Agent SDK and Claude Code Configuration

Configuring the Claude Agent SDK or Claude Code (permission modes such as default, acceptEdits,
plan, auto, dontAsk, and bypassPermissions; hooks; subagent definitions; headless or CI operation)
to support a team workflow within stated safety and automation guardrails.

Accountability for AI-Generated Code

Analyzing the review and accountability process of a team adopting AI-assisted development, and
identifying the control that preserves human ownership of AI-generated code.

6. How to Prepare
There is no single required course. Anthropic does not guarantee that any particular resource
ensures a passing result. Candidates are encouraged to combine hands-on production experience
with the resources below:

• Study the exam blueprint in Section 5 and self-assess against each objective

• Review the Claude Certified Architect – Foundations exam guide; the scope of that certification is
  assumed knowledge for this exam

• Review official Anthropic documentation and engineering guidance for the Claude Developer
  Platform, Agent Skills, Claude Code and the Claude Agent SDK, Claude Managed Agents, and the
  Model Context Protocol, as well as the feature-availability and data-handling differences across
  the Anthropic API, Amazon Bedrock, Google Vertex AI, and Microsoft Foundry

• Design and deliver at least one end-to-end Claude solution in production, including model and
  deployment-surface selection, prompt and context engineering, retrieval or tool integration, an
  evaluation suite, observability, and layered guardrails

• Practice the Professional competencies: evaluating proposed architectures and
  orchestrator/subagent decompositions against stated constraints, diagnosing prompt, retrieval,
  and tool failures from logs and traces, calibrating LLM-as-judge evaluators against human review,
  selecting reliability and security controls for integrations, placing guardrails and human-in-the-
  loop gates by reversibility and stakes, mapping compliance obligations to architectural controls,
  and reviewing requirements, decision records, and handoff packages for gaps

• Practice reviewing artifacts produced by others, including architecture diagrams, configuration
  files, logs and traces, evaluation results, and code, since exam scenarios present such artifacts
  and expect you to reason from them

• Complete the sample questions in Section 7 to familiarize yourself with item style

7. Sample Questions
These illustrative items show the style and cognitive level of the exam. They are not drawn from the
live item bank. Correct answers and rationale appear after the questions.

Sample 1 · Domain 1 — Solution Design and Architecture

A financial services firm is designing a Claude-based contract-analysis assistant. Its legal team
requires that customer documents and all model inputs remain inside the firm's existing cloud
provider boundary, where the firm already holds its data-residency attestations. The product team
wants the assistant to adopt newly released Claude features as soon as they are available, and the
platform team would prefer that Anthropic host and scale the agent loop so they do not have to own
session state. Which option correctly identifies the constraint that decides the architecture and the
trade-off the firm must accept?

A. Deploy through the firm's cloud marketplace surface; the residency constraint is binding, and the
firm accepts feature lag and ownership of the agent runtime and its session state.

B. Deploy on the Anthropic API with a hosted agent runtime; the hosting preference is binding, and
residency is addressed by a zero-data-retention arrangement.

C. Deploy on the Anthropic API for feature availability and mirror customer documents into the firm's
cloud provider; the feature-availability requirement is binding.

D. Deploy through the firm's cloud marketplace surface with a hosted agent runtime; all three
requirements are satisfied and no trade-off is required.

Sample 2 · Domain 3 — Integration

A Claude agent files expense reimbursements by calling a payments tool. During a traffic surge the
integration layer receives a burst of rate-limit errors, and the team's client wrapper retries every failed
request with exponential backoff. The next morning, finance reports that several employees were
reimbursed twice. Traces show that each duplicated payment corresponds to a request that timed
out on the client side after the payments tool had already executed. Which change most directly
resolves the failure without reintroducing it elsewhere?

A. Lengthen the client timeout and reduce the maximum retry count so that fewer requests are
retried during a surge.

B. Attach an idempotency key to each payment call so that the payments tool returns the original
result when a retried request repeats an action it has already completed.

C. Route payment requests through batch processing during surges, since batch workloads are not
subject to the same rate limits as real-time requests.

D. Add a system prompt instruction directing the model to check for an existing payment before
calling the payments tool again.

Sample 3 · Domain 5 — Governance, Safety, and Risk Management

An operations agent processes customer account-change requests through six steps: read the
request, look up the account, draft an update plan, update contact details, change the billing plan
(which triggers an immediate pro-rated charge), and send a confirmation email. To be safe, the team
placed a human approval gate before every tool call. Approvals now accumulate, and requests wait
several hours on average. Which revision keeps risk at an acceptable level while removing
unnecessary delay?

A. Remove all gates and rely on post-execution review of the audit log, since every action the agent
takes is logged.

B. Keep a pre-execution gate on the billing plan change only; let the remaining steps run without
approval, constrain the confirmation email to the address already on file for the account, and rely
on the audit log to reverse an incorrect contact-detail update.

C. Keep the gate on the update plan only, since a human who reviews the plan can catch problems
before any action is taken.

D. Replace the gates with a confidence threshold so that the agent requests approval only when it
reports low confidence in its plan.

Answer key and rationale

Sample 1: A. A residency obligation backed by existing attestations is a hard constraint that eliminates
any design in which model inputs leave the firm's cloud boundary. The marketplace surface satisfies
it, and the firm must accept the trade-offs that surface imposes: feature availability lags the first-
party API, and the agent loop and its session state become the firm's responsibility. Zero-data-
retention (B) governs how long data is held, not where it is processed, so it does not satisfy a
residency obligation. Mirroring documents (C) still sends model inputs outside the boundary. Option
D assumes a hosted runtime is available on every surface and that the requirements do not conflict;
surface choice constrains both runtime options and feature availability, so an answer claiming no
trade-off should be rejected.

Sample 2: B. The side-effecting tool executed before the client observed a result, so every retry
replays a completed action. An idempotency key makes retry safe by letting the tool recognize and
deduplicate the repeated request, which is the guard the objective calls for when retries meet side
effects. Adjusting timeouts and retry counts (A) reduces how often the race occurs but leaves the
mechanism in place. Batch processing (C) changes throughput characteristics but is not a fit for
synchronous side-effecting actions and does nothing about duplicate semantics. A prompt
instruction (D) relies on model behavior rather than an enforceable guard, and the retry happens in
the client wrapper, where the model never sees the earlier result.

Sample 3: B. Reversibility and stakes decide where a gate must sit. The billing change produces an
immediate financial effect that cannot be undone by the agent, so it warrants pre-execution approval.
Reading the request and looking up the account have no side effects, the contact-detail update is
reversible and auditable, and the outbound email is constrained deterministically rather than by
review. Post-execution review (A) cannot prevent an irreversible charge. Gating the plan (C) still
delays every request, and execution may diverge from the reviewed plan. A self-reported confidence
threshold (D) is not a reliable control for irreversible actions; a gate for an irreversible step must be
deterministic rather than left to the model's judgment.
