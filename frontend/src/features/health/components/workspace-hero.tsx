import { site } from "@/app/site";
import { Eyebrow } from "@/components/typography/eyebrow";
import { Badge } from "@/components/ui/badge";
import { useHealth } from "../use-health";
import { ConnectionBadge } from "./connection-badge";

function headline(health: ReturnType<typeof useHealth>): string {
  if (health.isPending) return "Connecting to your application…";
  if (health.isError) return "Your application isn't reachable yet";
  return health.data.message;
}

export function WorkspaceHero() {
  const health = useHealth();
  return (
    <section aria-labelledby="workspace-title" className="space-y-6">
      <Eyebrow>Make something yours</Eyebrow>
      <h1
        id="workspace-title"
        className="max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl"
      >
        {headline(health)}
      </h1>
      <p className="max-w-prose text-base leading-relaxed text-muted-foreground">
        A real frontend, a running backend and a place for your data. Tell your coding assistant
        what you want to build next.
      </p>
      <ul aria-label="Application status" className="flex flex-wrap gap-2">
        {site.stack.map((item) => (
          <li key={item}>
            <Badge variant="outline">{item}</Badge>
          </li>
        ))}
        <li>
          <ConnectionBadge health={health} />
        </li>
      </ul>
    </section>
  );
}
