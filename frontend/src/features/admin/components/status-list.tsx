import type { UseQueryResult } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useState, type ReactNode } from "react";
import { site } from "@/app/site";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { StatusWorkflow } from "@/lib/contracts";
import { problemMessage } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { adminCopy } from "../copy";
import { PanelEmpty, PanelError, PanelLoading } from "./panel-states";

type BadgeTone = "default" | "secondary" | "success" | "destructive" | "outline";

export interface StatusListProps<Item, Status extends string> {
  label: string;
  query: UseQueryResult<readonly Item[]>;
  workflow: StatusWorkflow<Status>;
  statusLabels: Readonly<Record<Status, string>>;
  actionLabels?: Readonly<Partial<Record<Status, string>>>;
  tones?: Readonly<Partial<Record<Status, BadgeTone>>>;
  empty: { title: string; body: string };
  getId: (item: Item) => string;
  getStatus: (item: Item) => Status;
  renderItem: (item: Item) => ReactNode;
  onStatusChange: (item: Item, next: Status) => void;
  pendingId?: string;
  changeError?: unknown;
}

function defaultTone<Status extends string>(workflow: StatusWorkflow<Status>, status: Status) {
  if (status === workflow.statuses[0]) return "default";
  return workflow.next[status].length === 0 ? "secondary" : "outline";
}

function StatusFilter<Status extends string>({
  statuses,
  labels,
  counts,
  value,
  onChange,
}: {
  statuses: readonly Status[];
  labels: Readonly<Record<Status, string>>;
  counts: ReadonlyMap<Status | "all", number>;
  value: Status | "all";
  onChange: (value: Status | "all") => void;
}) {
  const copy = adminCopy[site.locale].list;
  const options: (Status | "all")[] = ["all", ...statuses];
  return (
    <div role="group" aria-label={copy.filterLabel} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <Button
          key={option}
          size="sm"
          variant={option === value ? "default" : "outline"}
          aria-pressed={option === value}
          onClick={() => onChange(option)}
        >
          {option === "all" ? copy.all : labels[option]}
          <span className="tabular-nums opacity-70">{counts.get(option) ?? 0}</span>
        </Button>
      ))}
    </div>
  );
}

function countByStatus<Item, Status extends string>(
  items: readonly Item[],
  getStatus: (item: Item) => Status,
): Map<Status | "all", number> {
  const counts = new Map<Status | "all", number>([["all", items.length]]);
  for (const item of items) {
    const status = getStatus(item);
    counts.set(status, (counts.get(status) ?? 0) + 1);
  }
  return counts;
}

function StatusActions<Item, Status extends string>({
  item,
  props,
}: {
  item: Item;
  props: StatusListProps<Item, Status>;
}) {
  const copy = adminCopy[site.locale].list;
  const status = props.getStatus(item);
  const pending = props.pendingId === props.getId(item);
  return (
    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
      <Badge variant={props.tones?.[status] ?? defaultTone(props.workflow, status)}>
        {props.statusLabels[status]}
      </Badge>
      {props.workflow.next[status].map((next) => (
        <Button
          key={next}
          size="sm"
          variant="outline"
          disabled={props.pendingId !== undefined}
          onClick={() => props.onStatusChange(item, next)}
        >
          {pending && <LoaderCircle className="animate-spin" aria-hidden />}
          {props.actionLabels?.[next] ?? copy.moveTo(props.statusLabels[next])}
        </Button>
      ))}
    </div>
  );
}

export function StatusList<Item, Status extends string>(props: StatusListProps<Item, Status>) {
  const [filter, setFilter] = useState<Status | "all">("all");
  const { query } = props;
  if (query.isPending) return <PanelLoading label={props.label} />;
  if (query.isError) return <PanelError error={query.error} onRetry={() => void query.refetch()} />;
  if (query.data.length === 0) return <PanelEmpty {...props.empty} />;
  const visible = query.data.filter((item) => filter === "all" || props.getStatus(item) === filter);
  return (
    <div className="space-y-4">
      <StatusFilter
        statuses={props.workflow.statuses}
        labels={props.statusLabels}
        counts={countByStatus(query.data, props.getStatus)}
        value={filter}
        onChange={setFilter}
      />
      {props.changeError !== undefined && props.changeError !== null && (
        <p role="alert" className="text-sm text-destructive">
          {problemMessage(props.changeError, site.locale)}
        </p>
      )}
      {visible.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">
          {adminCopy[site.locale].list.noneInFilter}
        </p>
      ) : (
        <ul aria-label={props.label} className="divide-y rounded-xl border bg-card px-4">
          {visible.map((item) => (
            <li
              key={props.getId(item)}
              className={cn(
                "flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between",
                props.getStatus(item) === props.workflow.statuses[0] && "font-medium",
              )}
            >
              <div className="min-w-0 flex-1 space-y-1">{props.renderItem(item)}</div>
              <StatusActions item={item} props={props} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
