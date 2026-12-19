const knowledge = require('../../data/knowledge');

Page({
  data: {
    list: knowledge,
    emergencyNumbers: [
      { label: '火警', phone: '119' },
      { label: '急救', phone: '120' },
      { label: '报警', phone: '110' }
    ]
  },

  callPhone(event) {
    const phone = event.currentTarget.dataset.phone;
    if (!phone) return;
    wx.makePhoneCall({ phoneNumber: phone });
  }
});
