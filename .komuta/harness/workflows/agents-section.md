## Agent team

Work in this project can be run by a request-sized agent team. Its neutral sources live in
`.komuta/harness/` (template) and `.komuta/team/` (this project's team). Platform agent,
skill, command and permission files are generated from them by `npm run agents:sync`:
change the source, never the generated file. The guide is `.komuta/harness/README.md`.

1. Run `npm run team -- status`. Without a team, start with `npm run team -- assess`
   on `.komuta/work/request.md`.
2. Follow the workflow it names in `.komuta/harness/workflows/`.
3. Before each task read only the doing instance's file (`.komuta/team/agents/<name>.md`)
   and the story. Without subagents, run the roles one after another in this session and
   do not reuse the previous role's reasoning.
4. Load a skill by reading `.komuta/harness/skills/<name>/SKILL.md` when the platform does
   not load it for you.
5. Commit only with `node .komuta/harness/bin/komuta-agents commit`; it checks the role,
   paths and story rules. Never push: the platform saves to GitHub.

`npm run check` includes the team checks. These steps add to the working agreement above
and `.komuta/CONTEXT.md`; they do not replace them.
