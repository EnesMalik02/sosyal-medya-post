import { HARNESS } from "../../lib/project.mjs";
import { skillOutputs } from "../shared.mjs";

const SECTION = `${HARNESS}/workflows/agents-section.md`;

export default {
  id: "agents-md",
  outputs(ctx) {
    const outputs = skillOutputs(ctx, ".agents/skills");
    if (ctx.project.exists(SECTION))
      outputs.push({
        path: "AGENTS.md",
        block: "agent-team",
        source: SECTION,
        content: ctx.project.read(SECTION),
      });
    return outputs;
  },
};
