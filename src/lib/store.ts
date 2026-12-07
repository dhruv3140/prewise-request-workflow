import type { RequestItem, User } from "./types";

/**
 * In-memory storage (allowed by the brief). Kept on globalThis so Next.js
 * dev hot-reload and separate route bundles share one instance.
 * Swap this module for a database without touching the service layer.
 */
export const SEED_USERS: User[] = [
  { id: "u-creator-1", name: "Asha (Creator)", role: "Creator" },
  { id: "u-creator-2", name: "Ravi (Creator)", role: "Creator" },
  { id: "u-reviewer-1", name: "Meera (Reviewer)", role: "Reviewer" },
];

interface Db {
  users: Map<string, User>;
  requests: Map<string, RequestItem>;
}

const g = globalThis as unknown as { __requestDb?: Db };

function createDb(): Db {
  return {
    users: new Map(SEED_USERS.map((u) => [u.id, u])),
    requests: new Map(),
  };
}

export function getDb(): Db {
  if (!g.__requestDb) g.__requestDb = createDb();
  return g.__requestDb;
}

/** Test helper. */
export function resetDb(): void {
  g.__requestDb = createDb();
}
