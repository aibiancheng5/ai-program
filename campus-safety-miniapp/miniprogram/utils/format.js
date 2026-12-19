function pad(value) {
  return value < 10 ? '0' + value : '' + value;
}

// 把时间戳转成“今天 14:30 / 昨天 09:15 / 12月16日 14:30”
function formatReportTime(timestamp) {
  const time = Number(timestamp) || 0;
  if (!time) return '';

  const date = new Date(time);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
  const clock = pad(date.getHours()) + ':' + pad(date.getMinutes());

  if (time >= todayStart) return '今天 ' + clock;
  if (time >= yesterdayStart) return '昨天 ' + clock;
  return (date.getMonth() + 1) + '月' + date.getDate() + '日 ' + clock;
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 5) return '夜深了';
  if (hour < 11) return '早上好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

// 每天固定展示一条知识，避免每次刷新都跳来跳去。
function getDailyIndex(total) {
  if (!total || total < 1) return 0;
  const now = new Date();
  const yearStart = new Date(now.getFullYear(), 0, 0).getTime();
  const day = Math.floor((now.getTime() - yearStart) / (24 * 60 * 60 * 1000));
  return day % total;
}

module.exports = {
  formatReportTime,
  getGreeting,
  getDailyIndex
};
