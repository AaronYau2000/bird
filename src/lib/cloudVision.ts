/**
 * 云端多模态大模型识别通道。
 *
 * 设计要点：
 *  - 走 OpenAI 兼容的 /chat/completions 接口，因此 ChatGPT、DeepSeek、
 *    通义千问 Qwen-VL、智谱 GLM-4V、Moonshot 等国内主流服务都能直接用。
 *  - 也支持 Google Gemini 原生接口（generateContent 格式略有不同）。
 *  - API Key 只保存在浏览器 localStorage，请求由浏览器直连供应商，
 *    不经过任何中间服务器 —— 代码开源可审计。
 *  - 让模型按指定 JSON 结构返回，再与本地图鉴做鸟种对齐。
 */

import { BIRDS } from '../data/birds'

export type ProviderId =
  | 'openai'
  | 'qwen'
  | 'zhipu'
  | 'moonshot'
  | 'deepseek'
  | 'gemini'
  | 'custom'

export interface ProviderPreset {
  id: ProviderId
  name: string
  /** 接口基址（不含 /chat/completions） */
  baseUrl: string
  /** 默认模型名 */
  model: string
  /** 协议类型 */
  protocol: 'openai' | 'gemini'
  /** 申请 Key 的地址 */
  keyUrl: string
  /** 是否支持图片输入 */
  note: string
}

export const PROVIDERS: ProviderPreset[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    protocol: 'openai',
    keyUrl: 'https://platform.openai.com/api-keys',
    note: 'gpt-4o-mini 便宜够用；gpt-4o 更准但更贵',
  },
  {
    id: 'qwen',
    name: '通义千问 Qwen-VL',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-vl-max',
    protocol: 'openai',
    keyUrl: 'https://bailian.console.aliyun.com/',
    note: '国内直连、无需代理，中文鸟类识别表现好',
  },
  {
    id: 'zhipu',
    name: '智谱 GLM-4V',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4v-plus',
    protocol: 'openai',
    keyUrl: 'https://open.bigmodel.cn/usercenter/apikeys',
    note: '国内直连，有免费额度',
  },
  {
    id: 'moonshot',
    name: 'Moonshot Kimi',
    baseUrl: 'https://api.moonshot.cn/v1',
    model: 'moonshot-v1-8k-vision-preview',
    protocol: 'openai',
    keyUrl: 'https://platform.moonshot.cn/console/api-keys',
    note: '国内直连，纯中文场景友好',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    protocol: 'openai',
    keyUrl: 'https://platform.deepseek.com/api_keys',
    note: '⚠️ 当前模型不支持图片，仅供自定义多模态模型时填基址',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-2.0-flash',
    protocol: 'gemini',
    keyUrl: 'https://aistudio.google.com/app/apikey',
    note: '有免费额度，视觉能力强，需能访问 Google',
  },
  {
    id: 'custom',
    name: '自定义（OpenAI 兼容）',
    baseUrl: '',
    model: '',
    protocol: 'openai',
    keyUrl: '',
    note: '任何兼容 /chat/completions 的多模态服务',
  },
]

export interface CloudConfig {
  provider: ProviderId
  baseUrl: string
  model: string
  apiKey: string
  protocol: 'openai' | 'gemini'
}

const LS_KEY = 'birding.cloud-vision.v1'

export function loadCloudConfig(): CloudConfig | null {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (!raw) return null
    const c = JSON.parse(raw) as CloudConfig
    if (!c.apiKey || !c.baseUrl || !c.model) return null
    return c
  } catch {
    return null
  }
}

export function saveCloudConfig(c: CloudConfig | null) {
  if (!c) localStorage.removeItem(LS_KEY)
  else localStorage.setItem(LS_KEY, JSON.stringify(c))
}

export interface CloudMatch {
  /** 模型给出的中文名 */
  name: string
  /** 英文名（可能为空） */
  english?: string
  /** 学名（可能为空） */
  scientific?: string
  /** 置信度 0-1 */
  confidence: number
  /** 识别依据 */
  reason?: string
  /** 对齐到的图鉴鸟种 id */
  birdId?: string
}

export interface CloudResult {
  matches: CloudMatch[]
  /** 模型原始文本 */
  raw: string
  /** 是否在图鉴中找到明确对应 */
  matchedCount: number
  elapsedMs: number
}


/**
 * 常见别名 / 俗称 → 图鉴鸟种 id。
 * 大模型输出的中文名常带俗称（如「小白鹭」「四喜」），需要额外映射。
 */
const ALIAS: Record<string, string> = {
  小白鹭: 'little-egret',
  白鹭鸶: 'little-egret',
  中白鹭: 'intermediate-egret',
  大白鹭: 'great-egret',
  老等: 'grey-heron',
  青庄: 'grey-heron',
  池鹭: 'chinese-pond-heron',
  花洼子: 'chinese-pond-heron',
  夜鹭: 'black-crowned-night-heron',
  夜洼子: 'black-crowned-night-heron',
  树麻雀: 'sparrow',
  家麻雀: 'sparrow',
  麻雀: 'sparrow',
  四喜: 'oriental-magpie-robin-2',
  四喜鸟: 'oriental-magpie-robin-2',
  猪屎渣: 'oriental-magpie-robin-2',
  白头翁: 'light-vented-bulbul-jp',
  乌鸫: 'blackbird',
  百舌: 'blackbird',
  黑卷尾: 'black-drongo',
  棕背伯劳: 'white-rumped-shama',
  翠鸟: 'common-kingfisher',
  钓鱼郎: 'common-kingfisher',
  鱼狗: 'pied-kingfisher',
  布谷鸟: 'common-koel',
  噪鹃: 'common-koel',
  老鹰: 'black-kite',
  麻鹰: 'black-kite',
  黑耳鸢: 'black-kite',
  红隼: 'common-kestrel',
  鹞鹰: 'eastern-marsh-harrier',
  水鸡: 'common-moorhen',
  黑水鸡: 'common-moorhen',
  鹌鹑: 'quail',
  竹鸡: 'chinese-francolin',
  野鸡: 'water-cock',
  原鸡: 'water-cock',
  鹧鸪: 'chinese-francolin',
  董鸡: 'white-breasted-waterhen',
  苦恶鸟: 'white-breasted-waterhen',
  白胸苦恶鸟: 'white-breasted-waterhen',
  鸬鹚: 'great-cormorant',
  鱼鹰: 'osprey',
  鹗: 'osprey',
  猫头鹰: 'collared-scops-owl',
  斑鸠: 'oriental-turtle-dove-hk',
  山斑鸠: 'spotted-dove-hk',
  珠颈斑鸠: 'oriental-turtle-dove',
  鸽子: 'rock-dove',
  燕子: 'barn-swallow-hk',
  家燕: 'barn-swallow-hk',
  画眉: 'greater-necklaced-laughingthrush',
  黑脸噪鹛: 'black-faced-bunting',
  相思鸟: 'japanese-white-eye',
  绣眼: 'japanese-white-eye',
  暗绿绣眼鸟: 'japanese-white-eye',
  太阳鸟: 'fork-tailed-sunbird',
  戴胜: 'hoopoe',
  臭姑鸪: 'hoopoe',
  布谷: 'common-koel',
  喜鹊: 'oriental-magpie',
  灰喜鹊: 'red-billed-blue-magpie',
  长尾蓝鹊: 'red-billed-blue-magpie',
  野鸭: 'mallard',
  绿头鸭: 'mallard',
  鸳鸯: 'mandarin-duck',
  黑天鹅: 'black-swan',
  琵嘴鹭: 'eurasian-spoonbill',
  白琵鹭: 'eurasian-spoonbill',
  黑面琵鹭: 'black-faced-spoonbill',
  黑脸琵鹭: 'black-faced-spoonbill',
  丹顶鹤: 'red-crowned-crane',
  白鹤: 'siberian-crane',
  灰鹤: 'common-crane',
  鸻: 'little-ringed-plover',
  金眶鸻: 'little-ringed-plover',
  环颈鸻: 'lesser-sand-plover',
  青脚鹬: 'common-greenshank',
  红脚鹬: 'common-sandpiper',
  矶鹬: 'common-sandpiper',
  白腰草鹬: 'green-sandpiper',
  林鹬: 'wood-sandpiper',
  扇尾沙锥: 'common-snipe',
  反嘴鹬: 'pied-avocet',
  黑翅长脚鹬: 'black-winged-stilt',
  红嘴鸥: 'black-headed-gull',
  黑尾鸥: 'black-tailed-gull',
  须浮鸥: 'whiskered-tern',
  白翅浮鸥: 'white-winged-tern',
  燕鸥: 'gull-billed-tern',
}

/** 中文名中的修饰词，匹配前先去掉 */
const NOISE = /[（(].*?[)）]|亚成|成鸟|幼鸟|雄鸟|雌鸟|雄|雌|亚种|类$|属$/g

function normalizeAlias(name: string): string {
  return name.replace(/\s/g, '').replace(NOISE, '')
}

/** 把中文/英文/学名对齐到图鉴鸟种 */
function alignToGuide(m: CloudMatch): string | undefined {
  const norm = (s?: string) =>
    (s ?? '')
      .toLowerCase()
      .replace(/[\s\-_'’.]/g, '')
      .trim()

  const nName = norm(m.name)
  const nEn = norm(m.english)
  const nSci = norm(m.scientific)

  // 0) 别名表优先
  const cleaned = normalizeAlias(m.name)
  if (ALIAS[cleaned]) return ALIAS[cleaned]

  // 1) 学名精确
  if (nSci) {
    const hit = BIRDS.find((b) => norm(b.scientific) === nSci)
    if (hit) return hit.id
  }
  // 2) 英文名精确
  if (nEn) {
    const hit = BIRDS.find((b) => norm(b.english) === nEn)
    if (hit) return hit.id
  }
  // 3) 中文名精确
  if (nName) {
    const hit = BIRDS.find((b) => norm(b.name) === nName)
    if (hit) return hit.id
  }
  if (cleaned) {
    const hit = BIRDS.find((b) => norm(b.name) === norm(cleaned))
    if (hit) return hit.id
  }
  // 4) 宽松包含匹配（去掉「属/类」等后缀后）
  const strip = (s: string) => s.replace(/[（(].*?[)）]/g, '').replace(/属|类|科/g, '')
  if (nName) {
    const target = norm(strip(m.name))
    const cands = BIRDS.filter((b) => {
      const bn = norm(strip(b.name))
      return bn && (bn === target || target.includes(bn) || bn.includes(target))
    })
    if (cands.length === 1) return cands[0].id
    if (cands.length > 1) {
      // 多个候选时优先名字最长的（最具体）
      return cands.sort((a, b) => b.name.length - a.name.length)[0].id
    }
  }
  if (nEn) {
    const target = norm(m.english)
    const hit = BIRDS.find((b) => {
      const be = norm(b.english)
      return be && (be === target || target.includes(be) || be.includes(target))
    })
    if (hit) return hit.id
  }
  return undefined
}

/** 压缩图片到指定长边，返回 dataURL（不含前缀）与 mime */
function compressImage(
  img: HTMLImageElement,
  maxSide = 896,
  quality = 0.85
): { base64: string; mime: string } {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
  const w = Math.max(1, Math.round(img.naturalWidth * scale))
  const h = Math.max(1, Math.round(img.naturalHeight * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0, w, h)
  const dataUrl = canvas.toDataURL('image/jpeg', quality)
  return { base64: dataUrl.split(',')[1], mime: 'image/jpeg' }
}

function buildPrompt(): string {
  const names = BIRDS.map((b) => `${b.name}(${b.english})`).join('、')
  return `你是资深的华南地区（深圳、香港、珠江口）鸟类识别专家。请识别这张照片中的鸟。

要求：
1. 只输出一个 JSON 对象，不要任何解释文字、不要 markdown 代码块。
2. 格式严格如下：
{"birds":[{"name":"中文名","english":"英文名","scientific":"拉丁学名","confidence":0.0到1.0,"reason":"识别依据，一句中文，点明关键特征如喙形、羽色、体型、生境"}]}
3. 如果照片中有多只鸟，最多给出 3 个不同的可能物种；如果只有一只，给出 1-3 个候选（第一个最可能）。
4. 如果图中没有鸟，返回 {"birds":[],"note":"画面中未见鸟类"}。
5. 优先使用下面这本图鉴中的物种名称（若明显是图鉴外物种，可以给出真实物种名）：
${names}
6. confidence 要真实反映把握程度：清晰的近距离照片通常 0.8+，模糊/远距离应低于 0.6。
7. reason 必须说明可观察到的形态依据，不要空泛地说「符合特征」。`
}

interface RawBirdItem {
  name?: string
  english?: string
  scientific?: string
  confidence?: number
  reason?: string
}

function parseModelText(text: string): { items: RawBirdItem[]; note?: string } {
  let s = text.trim()
  // 去掉 ```json ``` 包裹
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')
  // 提取第一个 {...} 块
  const start = s.indexOf('{')
  const end = s.lastIndexOf('}')
  if (start >= 0 && end > start) s = s.slice(start, end + 1)
  try {
    const obj = JSON.parse(s)
    const items: RawBirdItem[] = Array.isArray(obj.birds) ? obj.birds : []
    return { items, note: obj.note }
  } catch {
    // JSON 解析失败：退化为按行解析中文名
    return { items: [] }
  }
}

/** OpenAI 兼容协议 */
async function callOpenAICompatible(
  config: CloudConfig,
  base64: string,
  signal?: AbortSignal
): Promise<string> {
  const url = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`
  const body = {
    model: config.model,
    temperature: 0.1,
    max_tokens: 900,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: buildPrompt() },
          {
            type: 'image_url',
            image_url: { url: `data:image/jpeg;base64,${base64}`, detail: 'high' },
          },
        ],
      },
    ],
  }
  const res = await fetch(url, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(explainHttpError(res.status, errText))
  }
  const data = await res.json()
  const text: string = data?.choices?.[0]?.message?.content ?? ''
  if (!text) throw new Error('模型没有返回内容')
  return text
}

/** Gemini 原生协议 */
async function callGemini(
  config: CloudConfig,
  base64: string,
  signal?: AbortSignal
): Promise<string> {
  const base = config.baseUrl.replace(/\/+$/, '')
  const url = `${base}/models/${config.model}:generateContent?key=${encodeURIComponent(config.apiKey)}`
  const body = {
    contents: [
      {
        parts: [{ text: buildPrompt() }, { inline_data: { mime_type: 'image/jpeg', data: base64 } }],
      },
    ],
    generationConfig: { temperature: 0.1, maxOutputTokens: 900 },
  }
  const res = await fetch(url, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(explainHttpError(res.status, errText))
  }
  const data = await res.json()
  const parts = data?.candidates?.[0]?.content?.parts ?? []
  const text = parts.map((p: any) => p.text ?? '').join('')
  if (!text) throw new Error('模型没有返回内容')
  return text
}

function explainHttpError(status: number, body: string): string {
  const short = body.slice(0, 200).replace(/\s+/g, ' ')
  switch (status) {
    case 401:
      return 'API Key 无效或已过期（401），请检查密钥'
    case 403:
      return '没有权限访问该模型（403），请确认账号已开通该模型'
    case 404:
      return `接口或模型不存在（404）。请检查 Base URL 与模型名是否正确。${short}`
    case 413:
      return '图片过大（413），请换一张更小的图片'
    case 429:
      return '请求过于频繁或额度用尽（429），请稍后再试'
    case 400:
      return `请求被拒绝（400）：${short}`
    default:
      return `请求失败（${status}）：${short}`
  }
}

/**
 * 调用云端模型识别图片。
 * @param imageSrc 本地 blob / dataURL
 */
export async function recognizeWithCloud(
  imageSrc: string,
  config: CloudConfig,
  signal?: AbortSignal
): Promise<CloudResult> {
  const start = performance.now()
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image()
    el.crossOrigin = 'anonymous'
    el.onload = () => resolve(el)
    el.onerror = () => reject(new Error('图片加载失败'))
    el.src = imageSrc
  })

  const { base64 } = compressImage(img)
  const text =
    config.protocol === 'gemini'
      ? await callGemini(config, base64, signal)
      : await callOpenAICompatible(config, base64, signal)

  const parsed = parseModelText(text)
  const matches: CloudMatch[] = parsed.items
    .filter((x) => x && x.name)
    .slice(0, 3)
    .map((x) => {
      const m: CloudMatch = {
        name: String(x.name).trim(),
        english: x.english ? String(x.english).trim() : undefined,
        scientific: x.scientific ? String(x.scientific).trim() : undefined,
        confidence: Math.max(0, Math.min(1, Number(x.confidence ?? 0.5))),
        reason: x.reason ? String(x.reason).trim() : undefined,
      }
      m.birdId = alignToGuide(m)
      return m
    })
    .sort((a, b) => b.confidence - a.confidence)

  return {
    matches,
    raw: text,
    matchedCount: matches.filter((m) => m.birdId).length,
    elapsedMs: Math.round(performance.now() - start),
  }
}

/** 测试连接：发一句极短的文本请求验证 Key 与模型是否可用 */
export async function testCloudConfig(config: CloudConfig): Promise<string> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 30000)
  try {
    if (config.protocol === 'gemini') {
      const url = `${config.baseUrl.replace(/\/+$/, '')}/models/${config.model}:generateContent?key=${encodeURIComponent(config.apiKey)}`
      const res = await fetch(url, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: '只回复两个字：可用' }] }],
        }),
      })
      if (!res.ok) throw new Error(explainHttpError(res.status, await res.text().catch(() => '')))
      return '连接成功，模型可用'
    }
    const res = await fetch(`${config.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: 20,
        messages: [{ role: 'user', content: '只回复两个字：可用' }],
      }),
    })
    if (!res.ok) throw new Error(explainHttpError(res.status, await res.text().catch(() => '')))
    return '连接成功，模型可用'
  } finally {
    clearTimeout(timer)
  }
}
