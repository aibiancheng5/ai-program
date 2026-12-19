Page({
  data: { records: [], loading: false, error: "" },
  onLoad() { this.reload(); },
  reload() {
    const app = getApp();
    this.setData({ loading: true, error: "" });
    wx.request({
      url: app.globalData.apiBase + "/reservations",
      header: { "x-demo-user": app.globalData.demoUserId },
      success: (res) => {
        if (res.statusCode === 200) this.setData({ records: res.data.records });
        else this.setData({ error: res.data.error || "读取失败" });
      },
      fail: () => this.setData({ error: "无法连接示例服务，请检查运行环境" }),
      complete: () => this.setData({ loading: false })
    });
  },
  cancel(event) {
    const id = event.currentTarget.dataset.id;
    wx.showModal({ title: "取消预约", content: "确认取消这条预约？", success: (choice) => {
      if (!choice.confirm) return;
      const app = getApp();
      wx.request({
        url: app.globalData.apiBase + "/reservations/" + encodeURIComponent(id) + "/cancel",
        method: "POST", header: { "x-demo-user": app.globalData.demoUserId },
        success: (res) => {
          if (res.statusCode === 200) this.reload();
          else wx.showToast({ title: res.data.error || "取消失败", icon: "none" });
        },
        fail: () => wx.showToast({ title: "请求失败，预约状态尚未确认", icon: "none" })
      });
    } });
  }
});
