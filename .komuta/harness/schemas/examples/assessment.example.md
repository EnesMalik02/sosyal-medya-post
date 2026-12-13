---
request: .komuta/work/request.md
request-sha256: "0000000000000000000000000000000000000000000000000000000000000000"
source: reviewed
scores:
  functional: { score: 0, rationale: "One page with a single form." }
  domain: { score: 0, rationale: "No business rules beyond input validation." }
  integrations: { score: 1, rationale: "One outgoing email provider." }
  data: { score: 0, rationale: "Messages are forwarded, not stored." }
  ui: { score: 1, rationale: "A static marketing page and a form." }
  infrastructure: { score: 1, rationale: "One service." }
  security: { score: 1, rationale: "Public form needs validation and abuse limits." }
  uncertainty: { score: 1, rationale: "Email provider and sender address are not given." }
total: 5
tier: S
capabilities: [frontend, backend, integration]
bounded-contexts:
  - { name: contact, summary: "Contact form and email delivery." }
risks: ["Spam through the public form."]
open-questions: ["Which address should receive the messages?"]
confidence: 0.8
injection: { detected: false, excerpts: [] }
decision: compose
---

# Assessment

The request is a single-page site with one integration.
