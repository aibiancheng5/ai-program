// 安全知识内容：由“内容与PPT”同学维护，标题和描述会同时出现在首页“每日一知”里。
module.exports = [
  {
    id: 'fire-corridor',
    category: '消防安全',
    title: '楼道不堆物，逃生路要通',
    desc: '纸箱、旧家具等杂物会堵塞疏散通道，也可能被烟头引燃。',
    action: '发现杂物堆放，拍照上报；不要将电动车或电池带入室内充电。',
    icon: '🔥',
    tone: 'fire'
  },
  {
    id: 'electric-socket',
    category: '用电安全',
    title: '插排不串联，大功率别共用',
    desc: '一个插排接多个大功率电器，容易过载发热；被压住、破损的电线也有隐患。',
    action: '电线发热、插头发黑或有焦味时，先断电并远离，联系宿管或电工处理。',
    icon: '⚡',
    tone: 'electric'
  },
  {
    id: 'ebike',
    category: '消防安全',
    title: '电动车不进楼，电池不入户',
    desc: '电动车和电池在室内、楼道充电，一旦起火会迅速产生浓烟并封堵逃生通道。',
    action: '到集中充电点充电；发现电池鼓包、异味或私自拉线充电，及时上报。',
    icon: '🛵',
    tone: 'fire'
  },
  {
    id: 'lab',
    category: '实验室',
    title: '化学品看标签，离开关电源',
    desc: '不明容器、混放试剂和无人看守的加热设备，都是实验室常见风险点。',
    action: '不随意触碰不明化学品；发现泄漏、异味或设备异常，立即离开并告知老师。',
    icon: '🧪',
    tone: 'lab'
  },
  {
    id: 'wet-floor',
    category: '防滑',
    title: '地面有水渍，先提醒再处理',
    desc: '楼梯口、食堂和洗手间附近的积水，容易让人滑倒。',
    action: '能安全处理就放置提示牌；不能处理时上报位置，提醒路过同学绕行。',
    icon: '💧',
    tone: 'environment'
  },
  {
    id: 'facility',
    category: '设施设备',
    title: '松动破损，别等“下次再说”',
    desc: '松动的灯罩、破损的护栏、摇晃的桌椅，都可能在某个瞬间造成伤害。',
    action: '拍清位置和破损处，说明具体楼栋楼层，提交上报并提醒同学暂时远离。',
    icon: '🔧',
    tone: 'facility'
  },
  {
    id: 'extinguisher',
    category: '应急技能',
    title: '灭火器四步：提、拔、握、压',
    desc: '先判断火势和自身退路；火势已大或浓烟蔓延时，不要冒险灭火。',
    action: '提灭火器、拔保险销、握喷管对准根部、压把手；同时呼喊他人报警并撤离。',
    icon: '🧯',
    tone: 'fire'
  },
  {
    id: 'evacuate',
    category: '应急疏散',
    title: '遇火不乘电梯，低姿捂鼻撤离',
    desc: '火灾中的浓烟比明火更危险，电梯可能断电停运。',
    action: '保持冷静，沿安全出口指示撤离；用湿毛巾捂住口鼻、低姿前进，到集合点报数。',
    icon: '🚪',
    tone: 'other'
  }
];
