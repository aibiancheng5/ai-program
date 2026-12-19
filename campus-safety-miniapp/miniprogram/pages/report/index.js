const { HAZARD_TYPES, QUICK_LOCATIONS, DRAFT_KEY } = require('../../utils/constants');
const { createReport } = require('../../services/report-service');

Page({
  data: {
    types: HAZARD_TYPES,
    quickLocations: QUICK_LOCATIONS,
    type: '',
    location: '',
    description: '',
    descLength: 0,
    photoPath: '',
    submitting: false
  },

  onShow() {
    // 从 AI 小助手点“去上报”时，会把描述临时放进草稿。
    try {
      const draft = wx.getStorageSync(DRAFT_KEY);
      if (!draft) return;
      wx.removeStorageSync(DRAFT_KEY);
      const description = String(draft.description || '');
      this.setData({
        type: draft.type || 'other',
        description,
        descLength: description.length
      });
      wx.showToast({ title: '已填入小助手的描述', icon: 'none' });
    } catch (error) {
      // 读不到草稿就保持空表单，不影响上报。
    }
  },

  selectType(event) {
    this.setData({ type: event.currentTarget.dataset.key });
  },

  chooseLocation(event) {
    this.setData({ location: event.currentTarget.dataset.place });
  },

  onLocationInput(event) {
    this.setData({ location: event.detail.value });
  },

  onDescriptionInput(event) {
    const value = event.detail.value;
    this.setData({
      description: value,
      descLength: value.length
    });
  },

  choosePhoto() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: (res) => {
        const file = res.tempFiles && res.tempFiles[0];
        if (file && file.tempFilePath) {
          this.setData({ photoPath: file.tempFilePath });
        }
      }
    });
  },

  removePhoto() {
    this.setData({ photoPath: '' });
  },

  savePhoto() {
    const photoPath = this.data.photoPath;
    if (!photoPath) return Promise.resolve('');

    // 临时图片在重启后可能失效，这里复制到小程序的持久文件目录。
    return new Promise((resolve) => {
      wx.saveFile({
        tempFilePath: photoPath,
        success: (res) => resolve(res.savedFilePath),
        fail: () => resolve(photoPath)
      });
    });
  },

  submitReport() {
    if (this.data.submitting) return;

    const type = this.data.type;
    const location = this.data.location.trim();
    const description = this.data.description.trim();

    if (!type) {
      wx.showToast({ title: '请先选择隐患类型', icon: 'none' });
      return;
    }
    if (!location) {
      wx.showToast({ title: '请填写隐患位置', icon: 'none' });
      return;
    }
    if (!description) {
      wx.showToast({ title: '请简单描述一下情况', icon: 'none' });
      return;
    }

    this.setData({ submitting: true });

    this.savePhoto()
      .then((savedPhotoPath) => {
        createReport({
          type,
          location,
          description,
          photoPath: savedPhotoPath
        });

        this.setData({
          type: '',
          location: '',
          description: '',
          descLength: 0,
          photoPath: '',
          submitting: false
        });

        wx.showToast({ title: '上报成功', icon: 'success', duration: 900 });
        setTimeout(() => {
          wx.switchTab({ url: '/pages/records/index' });
        }, 900);
      })
      .catch(() => {
        this.setData({ submitting: false });
        wx.showToast({ title: '保存失败，请再试一次', icon: 'none' });
      });
  }
});
