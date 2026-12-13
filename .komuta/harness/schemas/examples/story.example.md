---
id: STORY-001
title: Contact form sends the message by email
status: in-review
role: fullstack-dev
owner: fullstack-dev
context: contact
depends-on: []
files:
  [
    "backend/src/features/contact/**",
    "frontend/src/features/contact/**",
    "packages/contracts/src/contact.ts",
  ]
review-rounds: 0
review-verdict: pending
security-verdict: not-required
security-required: false
estimate: s
---

## Spec

A visitor fills in name, email and message; the API validates the input and sends one email to the owner.

### Acceptance criteria

- [ ] Invalid input returns problem+json 400 and nothing is sent.
- [ ] A valid message is sent once and the visitor sees a confirmation.

## Dev notes

## Review

## Security

## QA results
