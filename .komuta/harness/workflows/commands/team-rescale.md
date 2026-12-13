---
description: Check whether the team still fits the work and recompose it if needed.
argument-hint: "[--check]"
---

Run `npm run team -- rescale --check`. For each reason, re-review `.komuta/team/assessment.md` with the scope-assessment skill (actual stories, open changes-requested, budget), run `npm run team -- assess --reviewed`, then `npm run team -- rescale {{args}}` and report what changed in the team.
