/** 本地教学数据层。身份由示例请求头模拟，不能当作生产登录实现。 */
export function createStore() {
  return new Map([
    ["reservation-1", { id: "reservation-1", owner: "demo-user", room: "活动室", date: "2026-12-10 14:00", status: "booked" }],
    ["reservation-2", { id: "reservation-2", owner: "another-user", room: "会议室", date: "2026-12-10 15:00", status: "booked" }]
  ]);
}
export function listReservations(store, user) {
  if (!user) return { status: 401, body: { error: "缺少示例用户身份" } };
  return { status: 200, body: { records: [...store.values()].filter(r => r.owner === user).map(r => ({ ...r })) } };
}
export function cancelReservation(store, id, user) {
  if (!user) return { status: 401, body: { error: "缺少示例用户身份" } };
  const record = store.get(id);
  if (!record) return { status: 404, body: { error: "预约不存在" } };
  if (record.owner !== user) return { status: 403, body: { error: "无权修改该预约" } };
  record.status = "cancelled";
  return { status: 200, body: { record: { ...record } } };
}
