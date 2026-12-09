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
  /** 常用模型备选，供下拉选择 */
  models?: string[]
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
    models: ['qwen-vl-max', 'qwen-vl-plus', 'qwen-vl-turbo', 'qwen2.5-vl-72b-instruct'],
  },
  {
    id: 'zhipu',
    name: '智谱 GLM-4V',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4.6v',
    protocol: 'openai',
    keyUrl: 'https://open.bigmodel.cn/usercenter/apikeys',
    note: '国内直连；glm-4.6v-flash 免费，充值后可用 glm-5.3-flash',
    models: [
      'glm-4.6v-flash',
      'glm-4.6v-flashx',
      'glm-5.3-flash',
      'glm-4.6v',
      'glm-5.3-flashx',
      'glm-5v-turbo',
    ],
  },
  {
    id: 'moonshot',
    name: 'Kimi（月之暗面）',
    baseUrl: 'https://api.moonshot.cn/v1',
    model: 'kimi-k3.1-pro',
    protocol: 'openai',
    keyUrl: 'https://platform.moonshot.cn/console/api-keys',
    note: '国内直连，1M 上下文，中文鸟类知识扎实；按 token 计费，无免费额度',
    models: ['kimi-k3.1-pro', 'kimi-k3', 'kimi-k3.1-pro-highspeed'],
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

/** 默认服务商（构建时可通过 VITE_CLOUD_PROVIDER 指定） */
const DEFAULT_PROVIDER: ProviderId = 'zhipu'

/**
 * 构建期注入的默认配置。
 *
 * 在 `.env` / 部署环境里设置下列变量后，构建产物即自带可用配置，
 * 打开页面无需任何手动填写即可直接识别：
 *
 *   VITE_CLOUD_PROVIDER=zhipu
 *   VITE_CLOUD_BASE_URL=https://open.bigmodel.cn/api/paas/v4
 *   VITE_CLOUD_MODEL=glm-4.6v-flash
 *   VITE_CLOUD_API_KEY=xxxxxxxx.yyyyyyyyyyyyyyyy
 *
 * 注意：Vite 的 VITE_ 变量会被内联进前端 JS，属于「公开信息」。
 * 网页前端无法真正保密密钥，请务必使用限额低、可随时吊销的 Key，
 * 并优先选择免费模型（如 glm-4.6v-flash）。
 */
function readEnvConfig(): CloudConfig | null {
  const apiKey = (import.meta.env.VITE_CLOUD_API_KEY || '').trim()
  if (!apiKey) return null

  const providerId = (import.meta.env.VITE_CLOUD_PROVIDER || DEFAULT_PROVIDER) as ProviderId
  const preset = PROVIDERS.find((p) => p.id === providerId) ?? PROVIDERS.find((p) => p.id === DEFAULT_PROVIDER)!
  const baseUrl = (import.meta.env.VITE_CLOUD_BASE_URL || preset.baseUrl).trim().replace(/\/+$/, '')
  const model = (import.meta.env.VITE_CLOUD_MODEL || preset.model).trim()
  if (!baseUrl || !model) return null

  return { provider: preset.id, baseUrl, model, apiKey, protocol: preset.protocol }
}

/** 构建期是否注入了可直接使用的云端配置 */
export const ENV_CONFIG_AVAILABLE = Boolean((import.meta.env.VITE_CLOUD_API_KEY || '').trim())

export function loadCloudConfig(): CloudConfig | null {
  // 浏览器里保存过的配置优先，其次是构建期注入的默认配置
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (raw) {
      const c = JSON.parse(raw) as CloudConfig
      if (c.apiKey && c.baseUrl && c.model) return c
    }
  } catch {
    /* ignore corrupt storage */
  }
  return readEnvConfig()
}

export function saveCloudConfig(c: CloudConfig | null) {
  if (!c) localStorage.removeItem(LS_KEY)
  else localStorage.setItem(LS_KEY, JSON.stringify(c))
}

/**
 * 智谱 API Key 的格式是 `id.secret`（中间有一个点）。
 * 用户很容易只粘贴其中一段，或者把控制台里其他形态的字符串贴进来，
 * 与其让浏览器抛一个笼统的 "Failed to fetch"，不如提前给出明确提示。
 */
export function validateApiKeyShape(provider: ProviderId, apiKey: string): string | null {
  const key = apiKey.trim()
  if (!key) return '请先填写 API Key'

  if (provider === 'zhipu') {
    if (!key.includes('.')) {
      return [
        '智谱的 API Key 应为「id.secret」两段格式（中间有一个英文句点）。',
        '你填入的内容没有句点，多半是只复制了其中一段。',
        '请回到 https://open.bigmodel.cn/usercenter/apikeys 重新复制完整密钥。',
      ].join('\n')
    }
    const [id, secret] = key.split('.')
    if (!id || !secret) return '智谱 API Key 格式错误：应形如「id.secret」，请重新复制完整密钥。'
    if (!/^[a-zA-Z0-9]+$/.test(id) || !/^[a-zA-Z0-9]+$/.test(secret)) {
      return '智谱 API Key 只应包含字母和数字（以句点分隔两段），请检查是否复制进了空格或换行。'
    }
    if (secret.length < 16) {
      return '智谱 API Key 的密钥段长度异常，请重新完整复制（通常是 32 位）。'
    }
  }

  if (provider === 'openai' && !key.startsWith('sk-')) {
    return 'OpenAI 的 API Key 通常以 sk- 开头，请确认复制完整。'
  }

  if (provider === 'moonshot') {
    if (!key.startsWith('sk-')) {
      return [
        'Kimi 的 API Key 以「sk-」开头。',
        '请到 https://platform.moonshot.cn/console/api-keys 新建并完整复制。',
      ].join('\n')
    }
    if (key.length < 20) return 'Kimi API Key 长度异常，请确认没有漏复制。'
  }

  return null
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
  /** 模型自述的说明（如「画面中未见鸟类」） */
  note?: string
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

/**
 * 压缩图片到指定长边，返回 dataURL（不含前缀）与 mime。
 *
 * 为什么这么较劲：
 *  - iPhone 拍出来的原图是 HEIC，Safari 里 `new Image()` 直接加载失败，
 *    必须先转成 JPEG 再画进 canvas。
 *  - 请求体是 base64，比原文件大 33%。实测在 iOS Safari 上，
 *    几 MB 的 body 会让 fetch 直接抛 "Failed to fetch"（没有任何 HTTP 响应），
 *    表现成"连不上服务器"，其实是请求太大被浏览器掐断。
 *    所以这里把长边压到 1024、quality 降到 0.82，并做体积兜底。
 */
function compressImage(
  img: HTMLImageElement,
  maxSide = 1024,
  quality = 0.82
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

/** base64 上限：超过这个体积在 iOS Safari 上很容易触发 fetch 静默失败 */
const MAX_BASE64_CHARS = 900 * 1024

/**
 * iOS Safari 加载失败时常见的替代格式。
 * Safari 对 HEIC 有原生解码能力，但前提是走 <img> 标签；
 * 用 File/Blob 构造的 objectURL 有时解码不了，此时用 createImageBitmap 再试一次。
 */
async function decodeImage(src: string): Promise<HTMLImageElement> {
  const el = new Image()
  el.crossOrigin = 'anonymous'
  const ok = await new Promise<boolean>((resolve) => {
    el.onload = () => resolve(true)
    el.onerror = () => resolve(false)
    el.src = src
  })
  if (ok) return el

  // 兜底：createImageBitmap 对某些 blob 更宽容
  try {
    const blob = await (await fetch(src)).blob()
    const bmp = await createImageBitmap(blob)
    const canvas = document.createElement('canvas')
    canvas.width = bmp.width
    canvas.height = bmp.height
    canvas.getContext('2d')!.drawImage(bmp, 0, 0)
    const url = canvas.toDataURL('image/jpeg', 0.95)
    const el2 = new Image()
    await new Promise<void>((resolve, reject) => {
      el2.onload = () => resolve()
      el2.onerror = () => reject(new Error('decode failed'))
      el2.src = url
    })
    return el2
  } catch {
    throw new Error(
      [
        '图片无法解码。',
        'iPhone 直接拍照得到的是 HEIC 格式，部分浏览器无法读取。',
        '建议：在相册里把图片「转换为 JPEG」后再上传，或先用其他 App 导出为 JPG。',
      ].join('\n')
    )
  }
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

function parseModelText(text: string): { items: RawBirdItem[]; note?: string; raw?: string } {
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
    // JSON 解析失败：说明模型没按要求返回结构化结果。
    // 这里不静默吞掉——把原文作为 note 带出去，前端才能提示
    // 「模型返回了非预期的格式」，而不是误报成「图中没有鸟」。
    return { items: [], note: '__PARSE_FAILED__', raw: s.slice(0, 300) }
  }
}

/**
 * 智谱多模型降级链：某个模型限流 / 没额度时自动尝试下一个。
 * 顺序按「便宜优先、能力递增」排列。
 */
const ZHIPU_FALLBACKS = ['glm-4.6v-flash', 'glm-4.6v-flashx', 'glm-5.3-flash', 'glm-4.6v']

/**
 * Kimi 多模型降级链：K3 系列共用一套参数约束，互切无成本。
 * 顺序按「性价比优先」排列（kimi-k3 比 k3.1-pro 便宜约 35%）。
 */
const MOONSHOT_FALLBACKS = ['kimi-k3.1-pro', 'kimi-k3.1-pro-highspeed', 'kimi-k3']

/**
 * 有些服务商的参数是「固定值」，传别的值会直接报 400，只能不传。
 * 例如 Kimi K3 系列：temperature 固定 1.0（默认即 1.0），不能改成 0.1 追求稳定。
 */
function fixedParams(provider: ProviderId, model: string): { temperature?: number } {
  if (provider === 'moonshot' && /^kimi-k3/i.test(model)) return {}
  return { temperature: 0.1 }
}

/**
 * Kimi K3 系列的推理内容（reasoning_content）会占用 max_tokens 配额。
 *
 * 踩过的坑：max_tokens=900 时，模型还没输出正文就被自己的思考过程截断，
 * 返回 content 为空字符串，前端于是显示「没有在照片中识别出鸟类」——
 * 看起来像模型不认识，其实是被 max_tokens 卡住了。
 *
 * 解决：把 reasoning_effort 降到 "low"（少思考、多输出），
 * 同时把 max_tokens 提到 2000 留足余量。
 * 注意 max_tokens 设到 4000 时 Kimi 网关会偶发 502，2000 是稳定区间。
 */
function moonshotReasoningParams(provider: ProviderId, model: string): Record<string, unknown> {
  if (provider === 'moonshot' && /^kimi-k3/i.test(model)) {
    return { reasoning_effort: 'low' }
  }
  return {}
}

/** Kimi K3 系列需要更大的输出预算；其他服务商沿用 900 */
function maxTokensFor(provider: ProviderId, model: string): number {
  if (provider === 'moonshot' && /^kimi-k3/i.test(model)) return 2000
  return 900
}

/** 计算候选模型列表：当前模型排第一，随后是降级链里不重复的项 */
function modelCandidates(config: CloudConfig): string[] {
  const primary = config.model.trim()
  if (config.provider === 'zhipu') {
    const rest = ZHIPU_FALLBACKS.filter((m) => m !== primary)
    return [primary, ...rest]
  }
  if (config.provider === 'moonshot') {
    const rest = MOONSHOT_FALLBACKS.filter((m) => m !== primary)
    return [primary, ...rest]
  }
  return [primary]
}

/** 一次请求的结果 */
type Attempt =
  | { kind: 'ok'; res: Response; errText: string }
  | { kind: 'network'; reason: string }
  | { kind: 'aborted' }

/** 单次请求的超时（毫秒）。Kimi 视觉模型偶尔要 20 秒以上，别切太短 */
const REQUEST_TIMEOUT = 75_000

/**
 * 带重试的请求。
 *
 * 实测（iPhone 模拟器 + Kimi）：带图片的请求约有 1/6 概率在网关高负载时
 * 直接抛 "Failed to fetch"，没有任何 HTTP 响应；同样的请求重试一次就成功。
 * 这是服务端偶发抖动，不是用户网络或配置的问题，所以应该自动重试，
 * 而不是把一个「点重试按钮」丢给用户。
 */
async function fetchWithRetry(
  url: string,
  body: unknown,
  config: CloudConfig,
  signal?: AbortSignal,
  retries = 2
): Promise<Attempt> {
  let lastReason = '未知原因'
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (signal?.aborted) return { kind: 'aborted' }

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT)
    const onOuterAbort = () => controller.abort()
    signal?.addEventListener('abort', onOuterAbort, { once: true })

    try {
      const res = await fetch(url, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify(body),
      })

      // 5xx 属于服务端临时故障，重试有意义
      if (res.status >= 500 && attempt < retries) {
        lastReason = `服务端返回 ${res.status}`
        await res.text().catch(() => '')
        await sleep(800 * (attempt + 1))
        continue
      }

      const errText = await res.text().catch(() => '')
      return { kind: 'ok', res, errText }
    } catch (e) {
      if (signal?.aborted) return { kind: 'aborted' }

      const isTimeout = e instanceof DOMException && e.name === 'AbortError'
      lastReason = isTimeout
        ? `请求超过 ${Math.round(REQUEST_TIMEOUT / 1000)} 秒未响应`
        : e instanceof Error
          ? e.message
          : String(e)

      if (attempt < retries) {
        // 退避后重试：网络抖动通常几秒内就恢复
        await sleep(1000 * (attempt + 1))
        continue
      }
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', onOuterAbort)
    }
  }
  return { kind: 'network', reason: lastReason }
}

/** 等待若干毫秒 */
function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

/** OpenAI 兼容协议（含智谱的模型自动降级） */
async function callOpenAICompatible(
  config: CloudConfig,
  base64: string,
  signal?: AbortSignal
): Promise<string> {
  const url = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`
  const candidates = modelCandidates(config)
  const failures: string[] = []

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i]
    const body = {
      model,
      ...fixedParams(config.provider, model),
      ...moonshotReasoningParams(config.provider, model),
      max_tokens: maxTokensFor(config.provider, model),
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

    // 网络层失败是偶发的（Kimi 网关高负载时会静默掐断连接），
    // 重试一次大多能过。这里用自己的软超时，不依赖 AbortSignal，
    // 避免长响应被误杀。
    const attempt = await fetchWithRetry(url, body, config, signal)
    if (attempt.kind === 'aborted') throw new DOMException('Aborted', 'AbortError')
    if (attempt.kind === 'network') {
      failures.push(`${model}：网络请求失败（${attempt.reason}）`)
      if (i < candidates.length - 1) continue
      // 抛出「Failed to fetch」形态的原始错误，好让上层走 explainNetworkError
      // 给出那段带排查建议的详细提示
      throw new Error(`Failed to fetch: ${attempt.reason}`)
    }
    const { res, errText } = attempt

    if (!res.ok || res.headers.get('content-type')?.includes('json') === false) {
      // 智谱常以 HTTP 200 + error 字段返回业务错误，需要额外判断
      const bizErr = errText.includes('"error"')
      if ((!res.ok || bizErr) && isRetryableWithOtherModel(res.status, errText) && i < candidates.length - 1) {
        failures.push(`${model}：${explainHttpError(res.status, errText).split('\n')[0]}`)
        continue
      }
      throw new Error(explainHttpError(res.status, errText))
    }

    // errText 已经把响应体读掉了，这里不能再调 res.json()，
    // 直接解析已读到的文本，否则会报 "body stream already read"
    let data: any
    try {
      data = JSON.parse(errText)
    } catch {
      throw new Error(`模型返回了无法解析的内容：${errText.slice(0, 200)}`)
    }
    // 兜底：有些服务以 200 返回 error 对象
    if (data?.error) {
      const errText = JSON.stringify(data)
      if (isRetryableWithOtherModel(res.status, errText) && i < candidates.length - 1) {
        failures.push(`${model}：${explainHttpError(res.status, errText).split('\n')[0]}`)
        continue
      }
      throw new Error(explainHttpError(res.status, errText))
    }

    const text: string = data?.choices?.[0]?.message?.content ?? ''
    if (!text) {
      // 思考型模型（如 Kimi K3）可能把 max_tokens 全花在推理上，正文为空。
      // 这种情况下换个模型往往能解决，走降级链继续试。
      const finish = data?.choices?.[0]?.finish_reason
      const reason =
        finish === 'length'
          ? `模型输出被截断（finish_reason=length），可能推理占用了全部额度`
          : '模型没有返回内容'
      if (i < candidates.length - 1) {
        failures.push(`${model}：${reason}`)
        continue
      }
      throw new Error(
        `${reason}。可尝试在设置里换一个模型，或改用其他服务商（如智谱 glm-4.6v-flash）。`
      )
    }
    return text
  }

  throw new Error(
    `所有可用模型都未能完成识别（可能是限流或额度不足）：\n${failures.join('\n')}`
  )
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

/** 从响应体里提取智谱的业务错误码（如 1305 / 1113 / 1211） */
function zhipuErrorCode(body: string): string | null {
  try {
    const o = JSON.parse(body)
    const c = o?.error?.code
    return c != null ? String(c) : null
  } catch {
    const m = body.match(/"code"\s*:\s*"?(\d+)"?/)
    return m ? m[1] : null
  }
}

/**
 * 智谱的错误码有自己的含义，HTTP 状态码往往还是 200/429，
 * 直接套用通用文案会说偏，所以单独翻译。
 */
function explainZhipuError(status: number, body: string): string | null {
  const code = zhipuErrorCode(body)
  if (!code) {
    // 没有业务错误码时，至少把鉴权失败说清楚
    if (status === 401 || status === 403) return `智谱鉴权失败（HTTP ${status}），API Key 可能无效或已被撤销。`
    return null
  }
  switch (code) {
    case '1113':
      return [
        '智谱账号余额不足，当前模型没有可用额度。',
        '解决方式（二选一）：',
        '  · 改用免费模型 glm-4.6v-flash',
        '  · 到智谱控制台充值或领取资源包',
      ].join('\n')
    case '1302':
      return [
        '请求过于频繁，触发了智谱的速率限制（1302）。',
        '请等几秒再试；免费模型在高峰期限制较严。',
      ].join('\n')
    case '1305':
      return [
        '该模型当前访问量过大（1305），免费模型高峰期常见。',
        '系统已尝试自动切换其他模型；若仍失败，稍等几十秒再试。',
        '频繁遇到的话，充值后付费模型基本不会限流。',
      ].join('\n')
    case '1211':
      return '模型代码不存在。请检查模型名是否拼写正确（智谱当前视觉模型为 glm-4.6v / glm-4.6v-flash）。'
    case '1000':
    case '1001':
    case '1002':
    case '1003':
    case '1004':
      return `智谱身份验证失败（${code}），API Key 可能无效或已被撤销。`
    default:
      return null
  }
}

/** 这些错误属于「换个模型可能就好了」，值得自动降级重试 */
function isRetryableWithOtherModel(status: number, body: string): boolean {
  const code = zhipuErrorCode(body)
  // 1305 模型过载、1302 速率限制、1113 该模型无额度 → 换模型有意义
  if (code === '1305' || code === '1302' || code === '1113') return true
  // 通用限流
  if (status === 429) return true
  // Kimi：模型迁移 / 下线时返回 model_not_found，换 K3 里另一个型号可以救回来
  return /"code"\s*:\s*"model_not_found"/.test(body)
}

/**
 * Kimi 的错误体是 OpenAI 风格：{"error":{"type":"invalid_request_error","message":"..."}}。
 * 把最常见的几类翻译成人话，尤其是「余额不足」和「参数被固定值拒绝」，
 * 这两类原始报错对普通用户完全不可读。
 */
function explainMoonshotError(status: number, body: string): string | null {
  const short = body.slice(0, 260).replace(/\s+/g, ' ')
  if (/insufficient|balance|quota|欠费|余额/i.test(body)) {
    return [
      'Kimi 账户余额不足（按量计费，无免费额度）。',
      '解决方式：到 https://platform.moonshot.cn/console/info 充值，',
      '或先在设置里切换到智谱的免费模型 glm-4.6v-flash。',
    ].join('\n')
  }
  if (/temperature|top_p|fixed|固定值/i.test(body) && status === 400) {
    return `Kimi K3 系列部分参数为固定值，不能自定义（如 temperature 固定 1.0）。${short}`
  }
  if (/model_not_found|model_not_exist|不存在/i.test(body)) {
    return `Kimi 模型名不存在或已下线。当前可用视觉模型：kimi-k3.1-pro / kimi-k3 / kimi-k3.1-pro-highspeed。${short}`
  }
  if (status === 401 || status === 403) {
    return 'Kimi 鉴权失败，API Key 可能无效、已被删除或未开通对应模型权限。'
  }
  if (/rate_limit/i.test(body) || status === 429) {
    return 'Kimi 请求过于频繁（429），请隔几秒重试；并发上限可在控制台查看。'
  }
  return null
}

function explainHttpError(status: number, body: string): string {
  const zhipu = explainZhipuError(status, body)
  if (zhipu) return zhipu
  const moonshot = explainMoonshotError(status, body)
  if (moonshot) return moonshot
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
 * 把浏览器抛出的笼统 "Failed to fetch" 翻译成可操作的提示。
 *
 * fetch 失败只说明「没拿到响应」，原因有很多种：在 HTTPS 页面向
 * 非 HTTPS 端点发请求会被浏览器直接拦掉、对方的 CORS 策略不允许
 * 本域名、DNS 污染 / 网络不通、服务商要求走代理等。逐条排查成本很高，
 * 所以这里给出最可能的几条，并提供直接验证的办法。
 */
export function explainNetworkError(provider: ProviderId, e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e)
  if (!/failed to fetch|networkerror|load failed/i.test(msg)) {
    return msg
  }
  const host =
    PROVIDERS.find((p) => p.id === provider)?.baseUrl.replace(/^https?:\/\//, '').split('/')[0] ??
    '服务商'

  const keyTip =
    provider === 'zhipu'
      ? '④ 密钥格式错误：智谱的 Key 应为 id.secret 两段格式，末尾 4 位是 id。'
      : provider === 'moonshot'
        ? '④ 密钥格式错误：Kimi 的 Key 以 sk- 开头，注意别把控制台里的项目 ID 当成 Key。'
        : '④ 密钥格式错误：确认完整复制了 Key，没有多余空格或换行。'

  return [
    `无法连接到 ${host}（浏览器网络层失败，未收到任何 HTTP 响应）。`,
    '已自动重试 2 次仍未成功。常见原因（按可能性排序）：',
    '① 服务端临时故障：Kimi 网关在高峰期会掐断连接，稍等十几秒点「重试这张」通常就能成功；',
    '② 请求体过大：页面已自动压缩图片，若仍失败请换一张更小的照片；',
    '③ 网络/代理问题：确认能正常访问该服务商的网站（移动网络下尤其容易波动）；',
    '④ HTTPS 混合内容：若把 Base URL 改成了 http:// 开头的地址，浏览器会直接拦截；',
    '⑤ 跨域被拒：服务商未对本站域名开放 CORS；',
    keyTip,
    '排查建议：先点「测试连接」验证 Key 本身可用；若测试连接成功但识图失败，多半是第 ① 条。',
  ].join('\n')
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
  const img = await decodeImage(imageSrc)

  let { base64 } = compressImage(img)
  if (!base64) {
    throw new Error('图片压缩失败，请换一张照片重试。')
  }
  // 体积兜底：base64 超过 ~900KB 时，iOS Safari 的 fetch 很可能静默失败
  // （表现为「连不上服务器」）。这里主动降质重压一次。
  if (base64.length > MAX_BASE64_CHARS) {
    const smaller = compressImage(img, 768, 0.7)
    if (smaller.base64.length < base64.length) {
      base64 = smaller.base64
    }
  }

  const text =
    config.protocol === 'gemini'
      ? await callGemini(config, base64, signal)
      : await callOpenAICompatible(config, base64, signal)

  const parsed = parseModelText(text)

  // 模型没按要求返回 JSON：这是「格式错误」，不是「图中没有鸟」，
  // 必须区分开，否则用户会以为照片有问题而反复重试。
  if (parsed.note === '__PARSE_FAILED__') {
    throw new Error(
      [
        '模型没有按要求的 JSON 格式返回结果（这不是「图中没有鸟」）。',
        `模型返回：${parsed.raw || '（空）'}`,
        '常见原因：输出被 max_tokens 截断，或模型自行加了额外说明。',
        '建议：在设置里换一个模型后再试。',
      ].join('\n')
    )
  }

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
    note: parsed.note,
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
    const candidates = modelCandidates(config)
    const failures: string[] = []
    for (let i = 0; i < candidates.length; i++) {
      const model = candidates[i]
      const res = await fetch(`${config.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model,
          max_tokens: 20,
          messages: [{ role: 'user', content: '只回复两个字：可用' }],
        }),
      })
      const raw = await res.text().catch(() => '')
      const bizErr = raw.includes('"error"')
      if (!res.ok || bizErr) {
        if (isRetryableWithOtherModel(res.status, raw) && i < candidates.length - 1) {
          failures.push(`${model}：${explainHttpError(res.status, raw).split('\n')[0]}`)
          continue
        }
        throw new Error(explainHttpError(res.status, raw))
      }
      // 降级成功时明确告诉用户实际用的是哪个模型
      return i === 0
        ? '连接成功，模型可用'
        : `连接成功，但 ${candidates[0]} 不可用，已自动改用 ${model}`
    }
    throw new Error(`所有可用模型都不可用：\n${failures.join('\n')}`)
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw new Error('连接超时（30 秒），请检查网络或服务商状态')
    }
    // 已经翻译好的业务错误直接透出，不要再套一层网络文案
    if (
      e instanceof Error &&
      /^[^\n]*(智谱|Kimi|模型|API Key|接口|图片过大|请求|连接成功|账户余额|鉴权)/.test(e.message)
    ) {
      throw e
    }
    throw new Error(explainNetworkError(config.provider, e))
  } finally {
    clearTimeout(timer)
  }
}
