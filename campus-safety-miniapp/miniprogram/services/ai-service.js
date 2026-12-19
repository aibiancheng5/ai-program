const config = require('../config');

const TYPE_ADVICE = {
  electric: [
    '不要直接触碰发热、破损或裸露的电线和插座，先提醒周围同学远离。',
    '联系宿管、后勤或电工处理；如果出现冒烟、火花或焦味，立即切断电源并拨打 119。'
  ],
  fire: [
    '不要围观或自行处理明火，先确保自己处在安全位置。',
    '火势有扩大迹象时立即拨打 119，并从安全出口撤离，不要乘坐电梯。'
  ],
  facility: [
    '不要继续使用或攀爬受损设施，提醒附近同学暂时远离。',
    '记下具体楼栋和楼层并尽快上报，等待后勤或专业维修人员处理。'
  ],
  environment: [
    '先放置警示或提醒同学绕行，避免滑倒、绊倒。',
    '如果水渍、杂物范围较大，联系物业或后勤清理，并查找原因。'
  ],
  other: [
    '先远离可能存在危险的区域，不要独自冒险处理。',
    '拍照记录位置并尽快上报，紧急情况请联系老师或拨打 119/120。'
  ]
};

const HIGH_RISK_WORDS = [
  '着火', '起火', '明火', '冒烟', '火花', '漏电', '触电', '燃气', '煤气',
  '爆炸', '坍塌', '坠落', '受伤', '困人', '晕倒', '刺鼻', '有毒', '严重'
];

const MEDIUM_RISK_WORDS = [
  '发热', '破损', '裸露', '松动', '堵塞', '积水', '湿滑', '异味', '倾斜',
  '摇晃', '漏液', '漏水', '损坏', '断裂', '太暗', '不亮', '老化'
];

const LEVEL_META = {
  high: {
    label: '请立即处理',
    summary: '描述里有需要马上警惕的信号，请优先保证自身安全，不要自行冒险处理。'
  },
  medium: {
    label: '建议尽快上报',
    summary: '存在需要尽快关注的风险，建议先提醒周围同学，再尽快上报。'
  },
  low: {
    label: '可先上报确认',
    summary: '目前描述的风险信号不明显，可以先记录并上报，由老师或后勤进一步确认。'
  }
};

function includesAny(text, words) {
  return words.some((word) => text.indexOf(word) !== -1);
}

// 本地规则版：没有网络、没有云函数时也能演示。
function localSuggestion(payload) {
  const description = String(payload.description || '');
  const type = TYPE_ADVICE[payload.type] ? payload.type : 'other';

  let level = 'low';
  if (includesAny(description, HIGH_RISK_WORDS)) {
    level = 'high';
  } else if (includesAny(description, MEDIUM_RISK_WORDS)) {
    level = 'medium';
  }

  const meta = LEVEL_META[level];
  const suggestions = TYPE_ADVICE[type].slice(0, 2);

  if (level === 'high') {
    suggestions.unshift('先远离现场，确保自身安全；不要开关电器或使用明火；如有人员受伤、明火或浓烟，立刻拨打 119/120 并通知老师或保卫处。');
  } else if (level === 'medium') {
    suggestions.push('尽快通过小程序上报，等待专业人员处理；期间提醒同学不要靠近。');
  } else {
    suggestions.push('可以先上报，让老师或后勤进一步确认；如果情况有变化，请及时补充描述。');
  }

  return {
    level,
    levelLabel: meta.label,
    summary: meta.summary,
    suggestions: suggestions.slice(0, 3),
    source: 'local'
  };
}

function cloudReady() {
  return config.useCloudAi && !!config.cloudEnv && typeof wx !== 'undefined' && !!wx.cloud;
}

function callCloudAi(payload) {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name: 'aiTip',
      data: payload,
      success: (res) => {
        const result = res && res.result;
        if (!result || !result.ok) {
          reject(new Error((result && result.error) || 'AI 服务暂不可用'));
          return;
        }

        const data = result.data || {};
        resolve({
          level: data.level || 'low',
          levelLabel: data.levelLabel || '可先上报确认',
          summary: data.summary || '',
          suggestions: Array.isArray(data.suggestions)
            ? data.suggestions.filter(Boolean).slice(0, 4)
            : [],
          source: 'cloud'
        });
      },
      fail: reject
    });
  });
}

function getSuggestion(payload) {
  const input = {
    type: payload.type || 'other',
    typeLabel: payload.typeLabel || '',
    description: String(payload.description || '').trim()
  };

  if (!cloudReady()) {
    return Promise.resolve(localSuggestion(input));
  }

  return callCloudAi(input)
    .then((result) => {
      if (!result.suggestions.length) return localSuggestion(input);
      return result;
    })
    .catch((error) => {
      console.warn('AI 云函数调用失败，已使用本地建议', error);
      return localSuggestion(input);
    });
}

module.exports = {
  getSuggestion,
  localSuggestion
};
