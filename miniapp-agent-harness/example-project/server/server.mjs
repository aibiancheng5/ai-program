import http from "node:http";
import { pathToFileURL } from "node:url";
import { createStore, listReservations, cancelReservation } from "./domain.mjs";

export function createDemoServer(store = createStore()) {
  return http.createServer((req, res) => {
    const path = new URL(req.url, "http://127.0.0.1").pathname;
    const user = typeof req.headers["x-demo-user"] === "string" ? req.headers["x-demo-user"] : "";
    let result;
    if (req.method === "GET" && path === "/reservations") result = listReservations(store, user);
    else {
      const match = /^\/reservations\/([^/]+)\/cancel$/.exec(path);
      if (req.method === "POST" && match) {
        try { result = cancelReservation(store, decodeURIComponent(match[1]), user); }
        catch { result = { status: 400, body: { error: "无效预约编号" } }; }
      } else result = { status: 404, body: { error: "接口不存在" } };
    }
    res.writeHead(result.status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    res.end(JSON.stringify(result.body));
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.DEMO_PORT || 8765);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("DEMO_PORT必须是有效端口");
  createDemoServer().listen(port, "127.0.0.1", () => console.log(`本地教学服务：http://127.0.0.1:${port}`));
}
