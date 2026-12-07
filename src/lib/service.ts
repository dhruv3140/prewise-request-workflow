import { randomUUID } from "node:crypto";
import { AppError } from "./errors";
import { getDb } from "./store";
import { validateTransition } from "./transitions";
import type { Action, RequestItem, User } from "./types";
import type { CreateRequestInput } from "./schemas";

/** Business logic. Knows nothing about HTTP. */

export function listUsers(): User[] {
  return [...getDb().users.values()];
}

export function authenticate(userId: string | null): User {
  if (!userId) {
    throw new AppError("UNAUTHENTICATED", "Missing x-user-id header.");
  }
  const user = getDb().users.get(userId);
  if (!user) throw new AppError("UNAUTHENTICATED", `Unknown user "${userId}".`);
  return user;
}

function canView(user: User, item: RequestItem): boolean {
  if (user.role === "Reviewer") return true;
  return item.createdBy === user.id;
}

export function createRequest(user: User, input: CreateRequestInput): RequestItem {
  if (user.role !== "Creator") {
    throw new AppError("FORBIDDEN", "Only a Creator can create requests.");
  }
  const now = new Date().toISOString();
  const item: RequestItem = {
    id: randomUUID(),
    title: input.title,
    description: input.description,
    status: "Draft",
    createdBy: user.id,
    createdAt: now,
    updatedAt: now,
  };
  getDb().requests.set(item.id, item);
  return item;
}

export function listRequests(user: User): RequestItem[] {
  return [...getDb().requests.values()]
    .filter((r) => canView(user, r))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getRequest(user: User, id: string): RequestItem {
  const item = getDb().requests.get(id);
  // Hide existence of requests the user may not see.
  if (!item || !canView(user, item)) {
    throw new AppError("NOT_FOUND", `Request "${id}" not found.`);
  }
  return item;
}

export function transitionRequest(user: User, id: string, action: Action): RequestItem {
  const item = getRequest(user, id);
  const check = validateTransition({
    action,
    role: user.role,
    actorId: user.id,
    ownerId: item.createdBy,
    current: item.status,
  });
  if (!check.ok) throw new AppError(check.code, check.message, { action, current: item.status });
  item.status = check.to;
  item.updatedAt = new Date().toISOString();
  return item;
}
