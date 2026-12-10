2. Purpose and Value of the Credential
The primary purpose of the Claude Certified Developer – Foundations certification is to provide an
independent assessment of the knowledge, skills, and abilities required to build and ship Claude-
powered applications competently. Earning the credential signals to employers, clients, and teams
that the holder can take a Claude-based feature, agent, or workflow from requirement to working,
shipped software: choosing the right architecture and model, integrating the API correctly,
engineering prompts and context, building tools and MCP servers, evaluating and debugging
behavior, and applying secure-by-design practice.

Candidates who earn the credential can demonstrate that they are able to effectively apply
knowledge in the following areas:

• Choosing between workflow and agentic architectures, and building Claude Agent SDK agents,
  harnesses, and hooks that enforce required actions

• Integrating Claude through the Messages API and SDKs, including tool use, streaming, structured
  output, prompt caching, batch processing, and resilient error handling

• Operating and extending Claude Code, including configuration precedence, permission modes,
  Skills, plugins, hooks, and subagents

• Building evaluations, including calibrated LLM-as-judge harnesses and golden sets, and
  diagnosing failure modes from traces

• Selecting model tiers and thinking options, and optimizing cost and latency through caching,
  batching, and token budgets

• Engineering prompts and context to control behavior, prevent drift, harden output parsing, and
  ground answers in supplied documents

• Defending against prompt injection with layered, deterministic guardrails, least privilege, and
  correct credential handling

• Building custom tools and MCP servers, and choosing the right mechanism among built-in tools,
  custom tools, Skills, and MCP

3. Intended Audience
The certification is intended for technical professionals who build agents and workflows, integrate
Claude into applications, and ship Claude-powered products. This audience primarily comprises
software engineers, AI/ML engineers, full-stack and backend developers, and solutions engineers
who bridge Claude's capabilities and reliable, deployed products. They work across industries such
as healthcare, retail, technology, fintech, and enterprise SaaS.

Foundations candidates build, integrate, and ship: they are accountable for translating technical
requirements into working Claude-powered applications. They demonstrate proficiency across
Claude prompting, context engineering, tool use, and structured outputs, deliver with Claude Code,
and understand the tradeoffs in model selection (cost, latency, capability) and in capability
mechanism (built-in tools, custom tools, Skills, MCP).

The intended candidate typically has one to five years of software engineering experience and at
least six months of hands-on work with Claude. They are proficient in Python and/or TypeScript,
fluent with REST APIs, JSON, and CLI tools, and have a working understanding of LLM fundamentals,
agents, context management, and MCP. They work regularly with the Claude Developer Platform,
including the Messages API, the Claude Agent SDK, and Claude Managed Agents, with Claude Code
across the CLI, desktop, IDE, web, and mobile surfaces, and with the Model Context Protocol. They
are at home in production application codebases, in CI/CD pipelines and standard SDLC workflows
using tools such as Git and GitHub Actions, and in enterprise development settings with restrictive IT
policies.

4. Exam Details at a Glance
Credential              Claude Certified Developer – Foundations

Exam code               CCDV-F

Number of items         70, of which 60 are scored and 10 are unscored items. Unscored items are not
identified and do not affect your score.

Item format             Scenario-based multiple-choice items; each item states how many responses
to select

Time limit              120 minutes

Delivery                Proctored: online proctored and/or test center, per program policy

Prerequisites           None. The credential is awarded based on exam performance alone.

Passing score           Scaled score of 720 on a scale of 100–1,000

Exam fee                $125 USD

Validity period         12 months from the date the credential is awarded

Result reporting        Pass/fail with scaled score (100–1,000), plus percent-correct by domain on the
score report

5. Exam Content Outline (Blueprint)
The exam blueprint defines the content domains and skills measured and the approximate weight of
each domain on the exam. Weights reflect the relative importance of each domain to competent
performance as determined through the job task analysis and content validation surveys. The
percentages indicate the approximate proportion of scored items drawn from each domain.

Domain        Content Domain                                                                    Weight

1             Agents and Workflows                                                                   17%

2             Applications and Integration                                                          20%

3             Claude Code                                                                             8%

4             Eval, Testing, and Debugging                                                          10%

5             Model Selection and Optimization                                                      12%

6             Prompt and Context Engineering                                                         15%

7             Security and Safety                                                                     8%

8             Tools and MCP                                                                         10%

Total                                                                                               100%

Detailed objectives by domain

Each domain below lists the skills against which exam items are written. Skill descriptions summarize
the knowledge and competencies measured.

Domain 1: Agents and Workflows (17%)

Architecture and Runtime Selection

Evaluating whether a workflow or an agentic architecture fits a set of business requirements, error
tolerance, and audit constraints. This includes choosing the orchestrator and subagent
decomposition and selecting the execution environment: a self-hosted harness or a managed,
sandboxed agent runtime.

Agent SDK Construction and Hooks

Building and correcting Claude Agent SDK agent definitions, custom agent loops and harnesses, and
hook configurations so that required actions execute deterministically rather than at the model's
discretion.

Agent Pattern Diagnosis

Analyzing a trace or description of a misbehaving agent to identify which design pattern is missing or
misapplied, such as tool-use loop termination, subagent isolation, memory, or context-window
management, and selecting the pattern that corrects the behavior.

Domain 2: Applications and Integration (20%)

Messages API Mechanics

Applying Messages API mechanics in application code and API requests, including message
structure, tool use, streaming, vision, thinking, prompt caching, structured output, and stop reasons,
to produce the intended behavior, and choosing between realtime and batch processing.

Application Boundary and Surface Behavior

Evaluating an application design for how Claude interprets instructions on different surfaces, what
content crosses the application boundary, and whether its schema and session decisions meet the
stated requirements.

Configuration and SDLC Integration

Determining the correct configuration for a Claude system from its configuration artifacts and SDLC
context, including CLAUDE.md files, settings.json, model version pinning, prompt versioning, plugin
dependencies, and CI integration, and assessing how a configuration change affects each
environment.

Integration Resilience

Analyzing failing or degraded integration code and its error output to find the defect and select a
correction consistent with documented API error semantics. Defects include mishandled streaming
events and terminal-event semantics, retry and fallback logic that does not distinguish Anthropic's
error classes (rate limits, overloaded, invalid request, timeout), and faulty multi-format ingestion
through the Files API.

Domain 3: Claude Code (8%)

Claude Code Operation

Operating Claude Code correctly across the CLI, desktop, IDE, web, and mobile surfaces, including
session management, the CLAUDE.md hierarchy and precedence, settings.json, permission modes,
headless and streaming modes, and built-in commands.

Claude Code Customization and Extension

Analyzing a repeatable team workflow to choose the extension mechanism that fits it, whether a Skill,
plugin, Rules file, hook, subagent, or slash command, and authoring and packaging that extension for
distribution.

Domain 4: Eval, Testing, and Debugging (10%)

Evaluation Design

Constructing an evaluation that measures a stated quality goal for a Claude application or
component, including LLM-as-judge harnesses calibrated against human-labeled data, golden sets,
regression tests, and behavioral checks, and selecting defensible metrics.

Failure-Mode Diagnosis

Analyzing a trace excerpt or reproduction to identify the failure mode, such as hallucination, refusal,
under-acting, context loss, format drift, or inconsistent output; isolating whether it originates in the
integration layer or in model output; and selecting a recovery that addresses the cause rather than
the symptom.

Domain 5: Model Selection and Optimization (12%)

Generation Mechanics and Model Options
Applying an understanding of tokens, context windows, sampling and non-determinism, and model
options such as adaptive thinking and effort levels to predict, explain, and control an observed
behavior.

Model Tier Selection and Release Planning

Evaluating model tier options across quality, latency, and cost against task requirements and binding
constraints, justifying the selection, and planning for behavior change across model releases using
regression evaluations.

Cost Diagnosis and Optimization
Analyzing usage or cost data to identify the dominant cost driver, selecting the optimization that
addresses it, such as prompt caching (single, layered, and rolling breakpoints and checkpoint
placement), batch processing, or token budgets, and quantifying the expected impact.

Domain 6: Prompt and Context Engineering (15%)

Context Management for Long-Running Sessions

Analyzing context bloat or drift in a long-running session or agent and selecting the management
technique that restores intended behavior, such as compaction, tool-output pruning, subagent
isolation, or criteria for starting a fresh session.

Prompt Revision

Revising a prompt to close a gap between intended and actual output that regression evaluations
have exposed, using instruction clarity, system-versus-user placement, zero-, single-, or multi-shot
examples, output constraints, and input sanitization, closing the gap and keeping it closed.

Structured Output and Defensive Parsing

Applying structured outputs with strict schema validation, response validation, and defensive parsing
of free-text fallbacks to protect downstream code from malformed or unexpected model output.

Grounding and Source Citation

Constructing a request that grounds answers in the supplied documents, cites their source, and
returns 'not found' when the documents do not contain the answer. This includes deciding, based on
corpus size, cost, and freshness, whether to supply the full document set in context or retrieve only
the relevant passages.

Domain 7: Security and Safety (8%)

Prompt Injection and Jailbreak Defense

Analyzing the prompt-injection and jailbreak exposure of an agent that processes untrusted content,
and selecting layered mitigations that prevent data leakage and unintended actions without breaking
the agent's function.

Deterministic Guardrails and Least Privilege

Applying guardrail layering, least privilege, and hooks as deterministic enforcement so that
destructive actions cannot execute even under adversarial instruction.

API Key and Credential Handling

Handling Anthropic API keys and credentials correctly in development and production, including
server-side proxying rather than client embedding, workspace-scoped keys versus admin keys,
environment separation, rotation, and access monitoring, without exposing any key beyond its
intended scope.

Domain 8: Tools and MCP (10%)

Tool Design and Response Shaping

Implementing a tool for an integration need: a function schema, a description that drives correct
invocation, response shaping so the model receives a minimal and actionable result, error handling,
the choice of execution side, and an approval pattern, and assembling the tool set for performance.

MCP Server Development and Integration

Building, deploying, and integrating an MCP server into Claude applications and workflows, including
its resources, tools, and prompts, the choice of transport (stdio or HTTP), and authentication.

Capability Mechanism Selection
Evaluating built-in tools, custom tools, Skills, and MCP servers for a use case, based on where the
capability must live, who maintains it, and how Claude discovers and invokes it, and justifying the
selection.

6. How to Prepare
There is no single required course. Anthropic does not guarantee that any particular resource
ensures a passing result. Candidates are encouraged to combine hands-on development experience
with the resources below:

• Study the exam blueprint in Section 5 and self-assess against each objective

• Review official Anthropic documentation and engineering guidance for the Claude Developer
  Platform (Messages API, Claude Agent SDK, and Claude Managed Agents), Claude Code
  (including Skills, plugins, Rules files, hooks, and subagents), and MCP, as well as the differences
  between first-party API and cloud-platform deployments

• Build and ship at least one tool-using Claude agent or workflow, with the Claude Agent SDK or a
  custom harness, that includes custom tools or an MCP server, structured outputs, prompt
  caching, an evaluation run against a golden set, and deterministic guardrails

• Practice the Foundations competencies: deciding between workflow and agentic architectures,
  reading and writing correct Messages API interactions, diagnosing integration and agent failures
  from traces and error output, calibrating an LLM-as-judge evaluator against human labels, placing
  prompt-cache breakpoints, revising a failing prompt, grounding answers in supplied documents,
  and selecting the right capability mechanism among tools, Skills, and MCP

• Complete the sample questions in Section 7 to familiarize yourself with item style

7. Sample Questions
These illustrative items show the style and cognitive level of the exam. They are not drawn from the
live item bank. Correct answers and rationale appear after the questions.

Sample 1 · Domain 2 — Applications and Integration

A developer integrates a streaming Messages API call into a customer-support web application.
Users report that long answers sometimes end mid-sentence with no error shown. The handler
appends the text from each content_block_delta event to the page and treats the first
content_block_stop event as the end of the response; it never reads the stop reason. Which change
most directly fixes the defect?

A. Increase the maximum output tokens so that long answers are less likely to be cut off by the
output limit before they finish.

B. Treat message_stop as the terminal event and read the stop reason from message_delta, so that
a response stopped at the output limit is flagged rather than shown as complete.

C. Switch to a non-streaming request so that the full response arrives in a single payload once
generation has finished.

D. Retry the request with exponential backoff whenever a response arrives shorter than the length
expected for the question.

Sample 2 · Domain 5 — Model Selection and Optimization

A document-review service sends every request with the same system prompt and tool definitions
(several thousand tokens), followed by a per-customer policy document that changes a few times a
day, followed by the user's question. The team enabled prompt caching by placing a single cache
breakpoint after the user's question. Usage data shows almost no cache reads, and input tokens
remain the dominant cost. Which change produces the largest cost reduction without changing the
model's behavior?

A. Extend the cache lifetime on the existing breakpoint so that cached entries survive longer
between one request and the next from the same customer.

B. Place one breakpoint after the system prompt and tool definitions and a second after the policy
document, so each prefix is reused on its own schedule.

C. Switch the review step to a smaller model tier so that the same input tokens are billed at a lower
per-token rate.

D. Shorten the system prompt and tool descriptions so that fewer input tokens are sent on each
request, cached or not.

Sample 3 · Domain 8 — Tools and MCP

An order-support agent has a tool, get_order_status, with a single required parameter, order_id
(string). Traces show that the model frequently calls the tool with the customer's name instead of the
order identifier, receives an error, and then tells the customer that the order cannot be found. The tool
description reads "Looks up an order." Which revision most reliably corrects the behavior?

A. Add a system prompt instruction telling the model to always use identifiers rather than names
when it calls any tool, and to apologize to the customer whenever a lookup fails.

B. Rewrite the description to state that order_id is the alphanumeric order identifier, not a name,
with an example, and to ask for it when missing; return a structured error naming the expected
format.

C. Set tool_choice to force the tool to be called on every turn so that the model cannot skip the
lookup or answer the customer from memory.

D. Add a second tool, get_order_status_by_name, so that whichever value the model supplies, a
name or an identifier, the lookup succeeds and returns the order.

Answer key and rationale

Sample 1: B. In the streaming event sequence, content_block_stop closes a single content block, not
the message; a response that contains more than one block is cut off after the first, and because the
stop reason in message_delta is never read, a response that stopped at the output limit is presented
as a complete answer. message_stop is the terminal event. Raising the output limit (A) reduces how
often truncation occurs but does not detect it; abandoning streaming (C) hides the defect at the cost
of the streaming experience; retrying (D) treats a deterministic stop condition as a transient failure.

Sample 2: B. Prompt caching matches on an exact prefix up to a breakpoint. A breakpoint placed
after the user's question makes every request's prefix unique, so nothing is ever reused. Layering
breakpoints by change cadence, one after the content that never changes and one after the content
that changes a few times a day, lets the static prefix be reused across every customer and the policy
prefix across each customer's questions, with no change to what the model sees. A longer cache
lifetime (A) cannot help entries that are never matched; a smaller tier (C) changes behavior and
quality; trimming the prompt (D) yields a small saving and risks changing behavior.

Sample 3: B. The tool description and schema are what the model reads when deciding how to call a
tool, so the fix belongs there: naming the expected identifier, its format, and an example
disambiguates the parameter, instructing the model to ask for the identifier closes the path that
produced the error, and a structured error with the expected format lets the model recover rather
than report failure. A general system-prompt instruction (A) is weaker than guidance attached to the
tool itself; forcing the tool call (C) does not change the argument the model supplies; a lookup by
name (D) expands the tool surface, can return another customer's order on an ambiguous name, and
masks the missing-identifier case.
