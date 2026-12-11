import { WbHeaderStatus } from "./enums/enum.js";

/**
 * Checks whether transitioning from `currentStatus` to `nextStatus` is permitted
 * under the provided workflow transition map.
 *
 * Combines compile-time literal safety with runtime guards against non-string
 * inputs, unmapped keys, and `Object.prototype` property lookups.
 *
 * @template T - Union of valid string status literals.
 * @param workflow - Adjacency map pairing each status with its allowed next statuses.
 * @param currentStatus - The entity's existing status.
 * @param nextStatus - The target status to transition into.
 * @returns `true` if `nextStatus` is listed under `currentStatus`; otherwise `false`.
 *
 * @example
 * validateTransition(headerWorkflow, WbHeaderStatus.New, WbHeaderStatus.WorkInProgres); // true
 * validateTransition(headerWorkflow, WbHeaderStatus.Deleted, WbHeaderStatus.New); // false
 */
export function validateTransition<T extends string>(
  workflow: Record<T, readonly T[]>,
  currentStatus: T,
  nextStatus: T,
): boolean {
  if (typeof currentStatus !== "string") {
    return false;
  }

  const allowedNextStates = workflow[currentStatus];
  return (
    Array.isArray(allowedNextStates) && allowedNextStates.includes(nextStatus)
  );
}

/**
 * Directed state-transition matrix for workbook header statuses.
 *
 * Maps each current status to an immutable list of allowed next statuses.
 * An empty array (`[]`) marks a terminal state with no outgoing transitions.
 */
export const HeaderWorkflow = {
  [WbHeaderStatus.New]: [WbHeaderStatus.WorkInProgress, WbHeaderStatus.Deleted],
  [WbHeaderStatus.WorkInProgress]: [
    WbHeaderStatus.PublishInProgress,
    WbHeaderStatus.Published,
    WbHeaderStatus.Deleted,
  ],
  [WbHeaderStatus.PublishInProgress]: [
    WbHeaderStatus.PublishInProgress,
    WbHeaderStatus.Published,
    WbHeaderStatus.Deleted,
  ],
  [WbHeaderStatus.Published]: [WbHeaderStatus.Audited, WbHeaderStatus.Deleted],
  [WbHeaderStatus.Audited]: [WbHeaderStatus.Deleted],
  [WbHeaderStatus.Deleted]: [],
} as const satisfies Record<WbHeaderStatus, readonly WbHeaderStatus[]>;

export type HeaderWorkflow = typeof HeaderWorkflow;
