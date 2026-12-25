import assert from "node:assert/strict";
import test from "node:test";
import {
  authenticateUser,
  createSession,
  createUser,
  destroySession,
  hashPassword,
  ownerFromSessionToken,
  verifyPassword,
} from "../src/lib/auth";
import { pingDatabase } from "../src/lib/db";
import { createRequest, getRequest, listRequests } from "../src/lib/queries";

test("password hashing accepts the right password and rejects a wrong one", async () => {
  const stored = await hashPassword("correct-horse-battery");
  assert.equal(await verifyPassword("correct-horse-battery", stored), true);
  assert.equal(await verifyPassword("wrong-password", stored), false);
});

test("signup, login, logout, and wrong-password rejection", async () => {
  const email = `owner-${Date.now()}@clientchase.test`;
  const user = await createUser({ email, password: "correct-horse-battery", name: "Owner One" });
  assert.equal((await authenticateUser(email, "correct-horse-battery"))?.id, user.id);
  assert.equal(await authenticateUser(email, "nope-nope-nope"), null);

  const token = await createSession(user.id);
  const owner = await ownerFromSessionToken(token);
  assert.equal(owner?.user.email, email);
  await destroySession(token);
  assert.equal(await ownerFromSessionToken(token), null);
});

test("signed-in accounts only see their own workspace", async () => {
  const first = await createUser({
    email: `a-${Date.now()}@clientchase.test`,
    password: "correct-horse-battery",
    name: "Alpha",
  });
  const second = await createUser({
    email: `b-${Date.now()}@clientchase.test`,
    password: "correct-horse-battery",
    name: "Beta",
  });
  const firstOwner = await ownerFromSessionToken(await createSession(first.id));
  const secondOwner = await ownerFromSessionToken(await createSession(second.id));
  assert.ok(firstOwner && secondOwner);
  assert.notEqual(firstOwner.workspace.id, secondOwner.workspace.id);

  const request = await createRequest(firstOwner.workspace.id, {
    title: "Alpha only",
    client_name: "Alpha Client",
    client_email: "alpha@clientchase.test",
    due_date: null,
    items: [{ label: "Statement", required: true }],
  });
  assert.equal(await getRequest(secondOwner.workspace.id, request.id), null);
  const secondList = await listRequests(secondOwner.workspace.id);
  assert.equal(secondList.some((row) => row.id === request.id), false);
  assert.ok(await getRequest(firstOwner.workspace.id, request.id));
});

test("database health check succeeds", async () => {
  assert.equal(await pingDatabase(), true);
});
