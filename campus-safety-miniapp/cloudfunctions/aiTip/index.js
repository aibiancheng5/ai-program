const cloud = require('wx-server-sdk');
const https = require('https');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const DEEPSEEK_API_URL = process.env.DEEPSEEK_API_URL || 'https://api.deepseek.com/chat/completions';
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-chat';

const LEVEL_LABELS = {
  high: '请立即处理',
  medium: '建议尽快上报',
  low: '可先上报确认'
};

const SYSTEM_PROMPT = [
  '你是“校园安全随手拍”小程序的安全建议助手。你的建议必须保守、具体、可执行，不做医疗诊断，也不编造事实。',
  '请只返回一个 JSON 对象，不要使用 markdown 代码块，也不要添加额外解释。',
  'JSON 格式必须是：',
  '{"level":"high|medium|low","levelLabel":"请立即处理|建议尽快上报|可先上报确认","summary":"一到两句判断依据","suggestions":["建议1","建议2","建议3"]}',
  '判断规则：',
  '1. high：出现明火、冒烟、火花、漏电或触电、燃气泄漏、人员受伤或被困、坍塌坠落等紧急信号。此时建议先远离现场、通知老师或保卫处，必要时拨打 119 或 120。',
  '2. medium：电线发热破损、插排过载、楼道堵塞、地面湿滑积水、设施松动等需要尽快处理的风险。',
  '3. low：描述较轻微或信息不足，建议先上报确认。',
  '4. 最多返回 3 条建议，每条不超过 60 个汉字；不要承诺“已经修好”或“已经通知”。',
  '5. 只要涉及紧急信号，必须先提醒保证自身安全，不要自行冒险处理。'
].join('\n');

function requestDeepSeek(messages) {
  const body = JSON.stringify({
    model: DEEPSEEK_MODEL,
    messages,
    temperature: 0.2,
    max_tokens: 500,
    response_format: { type: 'json_object' }
  });

  return new Promise((resolve, reject) => {
    const url = new URL(DEEPSEEK_API_URL);
    const request = https.request(
      {
        hostname: url.hostname,
        port: url.port || 443,
        path: url.pathname + url.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          Authorization: 'Bearer ' + DEEPSEEK_API_KEY
        },
        timeout: 15000
      },
      (response) => {
        let raw = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => {
          raw += chunk;
        });
        response.on('end', () => {
          if (response.statusCode < 200 || response.statusCode >= 300) {
            reject(new Error('DeepSeek API 返回状态码 ' + response.statusCode));
            return;
          }
          try {
            const data = JSON.parse(raw);
            const content =
              data.choices &&
              data.choices[0] &&
              data.choices[0].message &&
              data.choices[0].message.content;
            if (!content) {
              reject(new Error('DeepSeek 返回内容为空'));
              return;
            }
            resolve(content);
          } catch (error) {
            reject(error);
          }
        });
      }
    );

    request.on('timeout', () => {
      request.destroy(new Error('DeepSeek 请求超时'));
    });
    request.on('error', reject);
    request.write(body);
    request.end();
  });
}

function parseModelContent(content) {
  const cleaned = String(content)
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (error) {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('AI 返回内容不是有效 JSON');
    return JSON.parse(match[0]);
  }
}

function normalizeResult(raw) {
  const level = ['high', 'medium', 'low'].indexOf(raw.level) !== -1 ? raw.level : 'low';
  const suggestions = Array.isArray(raw.suggestions)
    ? raw.suggestions
        .map((item) => String(item).trim().slice(0, 80))
        .filter(Boolean)
        .slice(0, 4)
    : [];

  return {
    level,
    levelLabel: typeof raw.levelLabel === 'string' && raw.levelLabel ? raw.levelLabel.slice(0, 20) : LEVEL_LABELS[level],
    summary: typeof raw.summary === 'string' ? raw.summary.slice(0, 200) : '',
    suggestions,
    source: 'cloud'
  };
}

exports.main = async (event) => {
  if (!DEEPSEEK_API_KEY) {
    return {
      ok: false,
      error: '云函数没有配置 DEEPSEEK_API_KEY 环境变量'
    };
  }

  const description = String((event && event.description) || '').trim().slice(0, 300);
  const typeLabel = String((event && event.typeLabel) || '其他').trim().slice(0, 20);

  if (description.length < 2) {
    return {
      ok: false,
      error: '请先填写隐患描述'
    };
  }

  try {
    const content = await requestDeepSeek([
      {
        role: 'system',
        content: SYSTEM_PROMPT
      },
      {
        role: 'user',
        content: '隐患类型：' + typeLabel + '\n学生描述：' + description
      }
    ]);

    const parsed = parseModelContent(content);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        error: 'AI 返回格式异常'
      };
    }

    return {
      ok: true,
      data: normalizeResult(parsed)
    };
  } catch (error) {
    console.error('aiTip 调用失败：', error);
    return {
      ok: false,
      error: 'AI 服务暂时不可用，请稍后再试'
    };
  }
};
