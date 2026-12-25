import type { RequestItem, RequestStatus } from "./types";

export function itemIsDone(item: RequestItem): boolean {
  return item.uploads.length > 0 || item.completed;
}

export function computeStatus(
  items: RequestItem[],
  markedComplete: boolean,
): RequestStatus {
  if (markedComplete) return "complete";
  const required = items.filter((item) => item.required);
  const pool = required.length > 0 ? required : items;
  if (pool.length === 0) return "not_started";
  const done = pool.filter(itemIsDone).length;
  if (done === 0) {
    const anyProgress = items.some((item) => itemIsDone(item) || item.client_note.trim() !== "");
    return anyProgress ? "partial" : "not_started";
  }
  if (done === pool.length) return "complete";
  return "partial";
}

export function progressCounts(items: RequestItem[]): {
  required_total: number;
  required_done: number;
  item_total: number;
  item_done: number;
} {
  const required = items.filter((item) => item.required);
  return {
    required_total: required.length,
    required_done: required.filter(itemIsDone).length,
    item_total: items.length,
    item_done: items.filter(itemIsDone).length,
  };
}

export function missingRequiredLabels(items: RequestItem[]): string[] {
  return items.filter((item) => item.required && !itemIsDone(item)).map((item) => item.label);
}
