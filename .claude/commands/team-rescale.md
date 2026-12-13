---
description: Check whether the team still fits the work and recompose it if needed.
argument-hint: "[--check]"
---
<!-- GENERATED — kaynak: .komuta/harness/workflows/commands/team-rescale.md; elle düzenlemeyin -->

Run `npm run team -- rescale --check`. For each reason, re-review `.komuta/team/assessment.md` with the scope-assessment skill (actual stories, open changes-requested, budget), run `npm run team -- assess --reviewed`, then `npm run team -- rescale $ARGUMENTS` and report what changed in the team.
