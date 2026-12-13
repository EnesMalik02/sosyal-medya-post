export interface StatusWorkflow<Status extends string> {
  readonly statuses: readonly [Status, ...Status[]];
  readonly next: Readonly<Record<Status, readonly Status[]>>;
}

export function defineStatusWorkflow<const Status extends string>(
  statuses: readonly [Status, ...Status[]],
  next: Readonly<Record<NoInfer<Status>, readonly NoInfer<Status>[]>>,
): StatusWorkflow<Status> {
  return { statuses, next };
}

export function canChangeStatus<Status extends string>(
  workflow: StatusWorkflow<Status>,
  from: Status,
  to: Status,
): boolean {
  return workflow.next[from].includes(to);
}

export const requestWorkflow = defineStatusWorkflow(["new", "in_progress", "done", "cancelled"], {
  new: ["in_progress", "cancelled"],
  in_progress: ["done", "cancelled"],
  done: [],
  cancelled: [],
});

export type RequestStatus = (typeof requestWorkflow.statuses)[number];
