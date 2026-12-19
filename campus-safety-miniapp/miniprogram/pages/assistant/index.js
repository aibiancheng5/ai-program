const { HAZARD_TYPES, DRAFT_KEY } = require('../../utils/constants');
const config = require('../../config');
const { getSuggestion } = require('../../services/ai-service');

Page({
  data: {
    types: HAZARD_TYPES,
    type: '',
    description: '',
    descLength: 0,
    loading: false,
    result: null,
    modeText: config.useCloudAi && config.cloudEnv ? '云端 AI 模式' : '本地规则演示模式'
  },

  selectType(event) {
    const key = event.currentTarget.dataset.key;
    this.setData({
      type: this.data.type === key ? '' : key,
      result: null
    });
  },

  onDescriptionInput(event) {
    const value = event.detail.value;
    this.setData({
      description: value,
      descLength: value.length,
      result: null
    });
  },

  getSuggestion() {
    if (this.data.loading) return;

    const description = this.data.description.trim();
    if (description.length < 4) {
      wx.showToast({ title: '再多写几个字描述一下', icon: 'none' });
      return;
    }

    const selected = HAZARD_TYPES.find((item) => item.key === this.data.type);
    this.setData({
      loading: true,
      result: null
    });

    getSuggestion({
      type: this.data.type || 'other',
      typeLabel: selected ? selected.label : '其他',
      description
    })
      .then((result) => {
        this.setData({
          loading: false,
          result
        });
      })
      .catch(() => {
        this.setData({ loading: false });
        wx.showToast({ title: '获取建议失败，请再试一次', icon: 'none' });
      });
  },

  useReport() {
    if (!this.data.result) return;
    try {
      wx.setStorageSync(DRAFT_KEY, {
        type: this.data.type || 'other',
        description: this.data.description.trim()
      });
    } catch (error) {
      // 草稿写入失败时仍然跳转，用户可以在上报页手动输入。
    }
    wx.switchTab({ url: '/pages/report/index' });
  }
});
