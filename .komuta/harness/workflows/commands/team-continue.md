---
description: Take the next orchestration turn for the team.
argument-hint: "[STORY-NNN]"
---

Use the team-orchestration skill. Run `npm run team -- status`, open the workflow it names and take its next step. When a story id is given ({{args}}), continue that story. Run each role with a fresh context from `.komuta/team/agents/<instance>.md`, then record the tokens with `npm run team -- usage`.
