import { canChangeStatus, type StatusWorkflow } from "@app/contracts";
import { ConflictError, NotFoundError } from "./errors.ts";

export interface StatusStore<Status extends string, Item extends { status: Status }> {
  find(id: string): Promise<Item | undefined>;
  updateStatus(id: string, from: Status, to: Status): Promise<Item | undefined>;
}

export interface StatusChange<Status extends string> {
  id: string;
  to: Status;
  notFound: string;
}

export async function changeStatus<Status extends string, Item extends { status: Status }>(
  workflow: StatusWorkflow<Status>,
  store: StatusStore<Status, Item>,
  change: StatusChange<Status>,
): Promise<Item> {
  const current = await store.find(change.id);
  if (!current) throw new NotFoundError(change.notFound);
  if (current.status === change.to) return current;
  if (!canChangeStatus(workflow, current.status, change.to)) {
    throw new ConflictError(`A ${current.status} record cannot move to ${change.to}.`);
  }
  const updated = await store.updateStatus(change.id, current.status, change.to);
  if (!updated) throw new ConflictError("The record changed meanwhile. Reload and try again.");
  return updated;
}
