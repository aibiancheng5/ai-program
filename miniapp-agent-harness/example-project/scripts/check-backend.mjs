import assert from "node:assert/strict";
import { once } from "node:events";
import { createDemoServer } from "../server/server.mjs";
const server = createDemoServer();
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = `http://127.0.0.1:${server.address().port}`;
const headers = { "x-demo-user": "demo-user" };
try {
  assert.equal((await fetch(base + "/reservations")).status, 401);
  assert.equal((await fetch(base + "/reservations/reservation-2/cancel", { method: "POST", headers })).status, 403);
  assert.equal((await fetch(base + "/reservations/missing/cancel", { method: "POST", headers })).status, 404);
  const cancelled = await fetch(base + "/reservations/reservation-1/cancel", { method: "POST", headers });
  assert.equal(cancelled.status, 200);
  assert.equal((await cancelled.json()).record.status, "cancelled");
  const refreshed = await (await fetch(base + "/reservations", { headers })).json();
  assert.equal(refreshed.records.length, 1);
  assert.equal(refreshed.records[0].status, "cancelled");
  assert.equal((await fetch(base + "/reservations/reservation-1/cancel", { method: "POST", headers })).status, 200);
  console.log("PASS：真实本地HTTP接口，覆盖缺身份、越权、不存在、取消、重新查询和重复请求。");
} finally { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
