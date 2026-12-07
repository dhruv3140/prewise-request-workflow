import type { Action, Role, Status } from "./types";

/**
 * Single source of truth for the workflow.
 * Each action names: which role may perform it, which statuses it may start
 * from, and which status it produces.
 */
interface Rule {
  role: Role;
  from: readonly Status[];
  to: Status;
  /** Creator actions are limited to the request's owner. */
  ownerOnly: boolean;
}

export const TRANSITION_RULES: Record<Action, Rule> = {
  submit: { role: "Creator", from: ["Draft"], to: "Submitted", ownerOnly: true },
  approve: { role: "Reviewer", from: ["Submitted"], to: "Approved", ownerOnly: false },
  reject: { role: "Reviewer", from: ["Submitted"], to: "Rejected", ownerOnly: false },
  // Cancel is allowed any time before approval and while the request is still live.
  cancel: { role: "Creator", from: ["Draft", "Submitted"], to: "Cancelled", ownerOnly: true },
};

export type TransitionCheck =
  | { ok: true; to: Status }
  | { ok: false; code: "FORBIDDEN" | "INVALID_TRANSITION"; message: string };

/** Centralized transition validation: role, ownership, then state. */
export function validateTransition(args: {
  action: Action;
  role: Role;
  actorId: string;
  ownerId: string;
  current: Status;
}): TransitionCheck {
  const rule = TRANSITION_RULES[args.action];

  if (args.role !== rule.role) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: `Only a ${rule.role} can ${args.action} a request.`,
    };
  }
  if (rule.ownerOnly && args.actorId !== args.ownerId) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: `Only the Creator who owns this request can ${args.action} it.`,
    };
  }
  if (!rule.from.includes(args.current)) {
    const hint =
      args.action === "cancel" && args.current === "Approved"
        ? "Approved requests can no longer be cancelled."
        : `Cannot ${args.action} a request that is ${args.current}. Allowed from: ${rule.from.join(", ")}.`;
    return { ok: false, code: "INVALID_TRANSITION", message: hint };
  }
  return { ok: true, to: rule.to };
}

/** Actions currently available to a user on a request (used by the UI and API). */
export function availableActions(args: {
  role: Role;
  actorId: string;
  ownerId: string;
  current: Status;
}): Action[] {
  return (Object.keys(TRANSITION_RULES) as Action[]).filter(
    (action) => validateTransition({ ...args, action }).ok,
  );
}
