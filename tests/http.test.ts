import assert from "node:assert/strict";
import test from "node:test";

const base = process.env.CLIENTCHASE_BASE_URL?.replace(/\/$/, "") ?? "";

function cookieFrom(response: Response): string {
  const raw = response.headers.getSetCookie?.() ?? [];
  const header = raw.find((value) => value.startsWith("cc_session=")) ?? response.headers.get("set-cookie") ?? "";
  const match = header.match(/cc_session=([^;]+)/);
  return match ? `cc_session=${match[1]}` : "";
}

async function json(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

test("production HTTP auth, health, and public portal routes", { skip: !base }, async () => {
  const health = await fetch(`${base}/api/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await json(health), { ok: true, database: "up" });

  for (const path of ["/", "/login", "/signup"]) {
    const page = await fetch(`${base}${path}`);
    assert.equal(page.status, 200, path);
    const html = await page.text();
    assert.match(html, /ClientChase/);
    assert.doesNotMatch(html, />C</);
  }

  const dashboard = await fetch(`${base}/dashboard`, { redirect: "manual" });
  assert.equal(dashboard.status, 307);
  assert.equal(new URL(dashboard.headers.get("location") ?? "", base).pathname, "/login");

  const ownerApi = await fetch(`${base}/api/requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  assert.equal(ownerApi.status, 401);

  const stamp = Date.now();
  const email = `http-${stamp}@clientchase.test`;
  const password = "correct-horse-battery";
  const signup = await fetch(`${base}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, name: "HTTP Owner" }),
  });
  assert.equal(signup.status, 200);
  const session = cookieFrom(signup);
  assert.ok(session);

  const wrong = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "wrong-password" }),
  });
  assert.equal(wrong.status, 401);

  const created = await fetch(`${base}/api/requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie: session },
    body: JSON.stringify({
      title: "HTTP checklist",
      client_name: "Portal Client",
      client_email: "portal@clientchase.test",
      due_date: null,
      items: [{ label: "Statement", required: true }],
      origin: base,
    }),
  });
  assert.equal(created.status, 200);
  const createdBody = await json(created);
  assert.equal(typeof createdBody.token, "string");

  const portal = await fetch(`${base}/r/${createdBody.token}`);
  assert.equal(portal.status, 200);
  const portalHtml = await portal.text();
  assert.match(portalHtml, /HTTP checklist/);
  assert.doesNotMatch(portalHtml, />C</);

  const otherEmail = `http-other-${stamp}@clientchase.test`;
  const otherSignup = await fetch(`${base}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: otherEmail, password, name: "Other Owner" }),
  });
  assert.equal(otherSignup.status, 200);
  const otherSession = cookieFrom(otherSignup);
  const isolated = await fetch(`${base}/dashboard/requests/${createdBody.id}`, {
    headers: { cookie: otherSession },
    redirect: "manual",
  });
  assert.equal(isolated.status, 404);

  const logout = await fetch(`${base}/api/auth/logout`, {
    method: "POST",
    headers: { cookie: session },
  });
  assert.equal(logout.status, 200);
  const afterLogout = await fetch(`${base}/api/requests/export`, { headers: { cookie: session } });
  assert.equal(afterLogout.status, 401);
});
