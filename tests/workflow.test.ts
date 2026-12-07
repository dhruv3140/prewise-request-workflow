import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { AppError } from "../src/lib/errors";
import { createRequestSchema, transitionSchema } from "../src/lib/schemas";
import { authenticate, createRequest, getRequest, listRequests, transitionRequest } from "../src/lib/service";
import { resetDb } from "../src/lib/store";
import { validateTransition } from "../src/lib/transitions";

const creator = () => authenticate("u-creator-1");
const other = () => authenticate("u-creator-2");
const reviewer = () => authenticate("u-reviewer-1");

function code(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    if (e instanceof AppError) return e.code;
    throw e;
  }
  return "NO_ERROR";
}

beforeEach(() => resetDb());

describe("validation", () => {
  it("rejects missing or short fields", () => {
    assert.equal(createRequestSchema.safeParse({ title: "", description: "x" }).success, false);
    assert.equal(createRequestSchema.safeParse({ title: "Valid title" }).success, false);
    assert.equal(createRequestSchema.safeParse({ title: "Valid title", description: "ok", extra: 1 }).success, false);
    assert.equal(createRequestSchema.safeParse({ title: "Valid title", description: "ok" }).success, true);
  });
  it("rejects unknown actions", () => {
    assert.equal(transitionSchema.safeParse({ action: "delete" }).success, false);
  });
});

describe("workflow", () => {
  it("creates a Draft by default", () => {
    const r = createRequest(creator(), { title: "Laptop", description: "Need one" });
    assert.equal(r.status, "Draft");
    assert.equal(r.createdBy, "u-creator-1");
  });

  it("reviewers cannot create", () => {
    assert.equal(code(() => createRequest(reviewer(), { title: "Nope", description: "x" })), "FORBIDDEN");
  });

  it("happy path: Draft -> Submitted -> Approved", () => {
    const r = createRequest(creator(), { title: "Laptop", description: "Need one" });
    assert.equal(transitionRequest(creator(), r.id, "submit").status, "Submitted");
    assert.equal(transitionRequest(reviewer(), r.id, "approve").status, "Approved");
  });

  it("reject path", () => {
    const r = createRequest(creator(), { title: "Laptop", description: "Need one" });
    transitionRequest(creator(), r.id, "submit");
    assert.equal(transitionRequest(reviewer(), r.id, "reject").status, "Rejected");
  });

  it("reviewer cannot submit; creator cannot approve", () => {
    const r = createRequest(creator(), { title: "Laptop", description: "Need one" });
    assert.equal(code(() => transitionRequest(reviewer(), r.id, "submit")), "FORBIDDEN");
    assert.equal(code(() => transitionRequest(reviewer(), r.id, "approve")), "INVALID_TRANSITION"); // still a Draft
    transitionRequest(creator(), r.id, "submit");
    assert.equal(code(() => transitionRequest(creator(), r.id, "approve")), "FORBIDDEN");
    assert.equal(code(() => transitionRequest(reviewer(), r.id, "submit")), "FORBIDDEN");
  });

  it("approve/reject only from Submitted", () => {
    const r = createRequest(creator(), { title: "Laptop", description: "Need one" });
    assert.equal(validateTransition({ action: "approve", role: "Reviewer", actorId: "x", ownerId: r.createdBy, current: "Draft" }).ok, false);
    transitionRequest(creator(), r.id, "submit");
    transitionRequest(reviewer(), r.id, "approve");
    assert.equal(code(() => transitionRequest(reviewer(), r.id, "reject")), "INVALID_TRANSITION");
  });

  it("cancel allowed from Draft and Submitted, blocked after Approved", () => {
    const a = createRequest(creator(), { title: "A request", description: "d" });
    assert.equal(transitionRequest(creator(), a.id, "cancel").status, "Cancelled");
    const b = createRequest(creator(), { title: "B request", description: "d" });
    transitionRequest(creator(), b.id, "submit");
    assert.equal(transitionRequest(creator(), b.id, "cancel").status, "Cancelled");
    const c = createRequest(creator(), { title: "C request", description: "d" });
    transitionRequest(creator(), c.id, "submit");
    transitionRequest(reviewer(), c.id, "approve");
    assert.equal(code(() => transitionRequest(creator(), c.id, "cancel")), "INVALID_TRANSITION");
  });

  it("invalid transitions: double submit, terminal states", () => {
    const r = createRequest(creator(), { title: "Laptop", description: "Need one" });
    transitionRequest(creator(), r.id, "submit");
    assert.equal(code(() => transitionRequest(creator(), r.id, "submit")), "INVALID_TRANSITION");
    transitionRequest(creator(), r.id, "cancel");
    assert.equal(code(() => transitionRequest(creator(), r.id, "cancel")), "INVALID_TRANSITION");
  });

  it("only the owner can act; other creators cannot see the request", () => {
    const r = createRequest(creator(), { title: "Laptop", description: "Need one" });
    assert.equal(code(() => getRequest(other(), r.id)), "NOT_FOUND");
    assert.equal(code(() => transitionRequest(other(), r.id, "submit")), "NOT_FOUND");
  });

  it("listing is scoped by role", () => {
    const r = createRequest(creator(), { title: "Laptop", description: "Need one" });
    assert.equal(listRequests(creator()).length, 1);
    assert.equal(listRequests(other()).length, 0);
    assert.equal(listRequests(reviewer()).length, 1); // reviewers see all requests
    transitionRequest(creator(), r.id, "submit");
    assert.equal(listRequests(reviewer())[0].status, "Submitted");
  });

  it("unknown or missing user is unauthenticated", () => {
    assert.equal(code(() => authenticate(null)), "UNAUTHENTICATED");
    assert.equal(code(() => authenticate("ghost")), "UNAUTHENTICATED");
  });
});
