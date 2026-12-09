/**
 * 浏览器端鸟类识别引擎。
 *
 * 方案：TensorFlow.js + MobileNetV2（ImageNet-1000 分类）
 *  - 模型完全在浏览器本地运行，照片不会上传任何服务器
 *  - 输出 1000 类的 softmax 概率
 *  - 通过「类别→鸟种映射」把结果映射到观鸟图鉴中的鸟种
 *  - 相似度 = 经温度与鸟类先验加权后的匹配度（0-100）
 *
 * 说明：ImageNet 只包含约 60 个鸟类类别，对华南/香港的常见鸟覆盖有限。
 * 因此我们额外提供一个「视觉特征相似度」算法 —— 把用户照片与图鉴中每张插画
 * 提取颜色直方图 + 感知哈希，计算结构相似度，与分类结果融合得到更稳健的相似度。
 */

import IMAGENET_CLASSES_RAW from '../data/imagenet-classes.json'
import { IMAGENET_LABEL_ZH, IMAGENET_TO_BIRD, BIRD_CLASS_INDICES } from '../data/imagenet-map'

const IMAGENET_CLASSES = IMAGENET_CLASSES_RAW as string[]

export interface Prediction {
  /** ImageNet 类别索引 */
  index: number
  /** ImageNet 原始标签 */
  rawLabel: string
  /** 中文标签 */
  label: string
  /** 模型原始概率 0-1 */
  probability: number
  /** 映射到的图鉴鸟种 id（可能为空） */
  birdId?: string
  /** 最终相似度 0-100 */
  similarity: number
  /** 相似度来源说明 */
  source: 'model' | 'visual' | 'hybrid'
}

export interface RecognizeResult {
  predictions: Prediction[]
  /** 图像处理耗时 ms */
  elapsedMs: number
  /** 是否使用了视觉相似度补充 */
  usedVisual: boolean
}

type TF = typeof import('@tensorflow/tfjs')

let tfLib: TF | null = null
let modelPromise: Promise<any> | null = null
let loadState: 'idle' | 'loading' | 'ready' | 'error' = 'idle'
let loadError: string | null = null

export function getLoadState() {
  return { state: loadState, error: loadError }
}

/** 动态加载 TF.js 并初始化模型（只加载一次） */
export async function loadModel(): Promise<any> {
  if (modelPromise) return modelPromise

  loadState = 'loading'
  loadError = null

  modelPromise = (async () => {
    // 从同源静态资源加载 TF.js，避免依赖 CDN
    const script = document.createElement('script')
    script.src = `${import.meta.env.BASE_URL}tf.min.js`
    script.async = true
    document.head.appendChild(script)

    await new Promise<void>((resolve, reject) => {
      script.onload = () => resolve()
      script.onerror = () => reject(new Error('TF.js 加载失败'))
      const timer = window.setTimeout(
        () => reject(new Error('TF.js 加载超时')),
        30000
      )
      script.addEventListener('load', () => {
        window.clearTimeout(timer)
        resolve()
      })
    })

    const tf = (window as any).tf as TF
    if (!tf) throw new Error('TF.js 未正确初始化')
    tfLib = tf

    // 优先 WebGL，回退 CPU
    try {
      await tf.ready()
      if (!tf.getBackend() || tf.getBackend() === 'cpu') {
        // 尝试 webgl
        try {
          await tf.setBackend('webgl')
        } catch {
          /* 保留 cpu */
        }
      }
    } catch {
      /* ignore */
    }

    const modelUrl = `${import.meta.env.BASE_URL}model/mobilenet/model.json`
    const model = await tf.loadGraphModel(modelUrl)
    loadState = 'ready'
    return model
  })()

  try {
    return await modelPromise
  } catch (e) {
    loadState = 'error'
    loadError = e instanceof Error ? e.message : String(e)
    modelPromise = null
    throw e
  }
}

/** 从 URL 加载图片元素 */
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('图片加载失败'))
    img.src = src
  })
}

/** 把图片绘制到 224x224 的画布 */
function toCanvas(img: HTMLImageElement, size = 224): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  // 居中裁剪为正方形
  const side = Math.min(img.naturalWidth, img.naturalHeight)
  const sx = (img.naturalWidth - side) / 2
  const sy = (img.naturalHeight - side) / 2
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size)
  return canvas
}

/**
 * 提取视觉特征：RGB 颜色直方图（4x4x4 = 64 维，归一化）+ 感知哈希（64 位）
 */
export function extractFeatures(img: HTMLImageElement) {
  const size = 32
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, size, size)
  const { data } = ctx.getImageData(0, 0, size, size)

  // 颜色直方图 4x4x4
  const hist = new Array(64).fill(0)
  const gray = new Array(size * size).fill(0)
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const r = data[i] >> 6
    const g = data[i + 1] >> 6
    const b = data[i + 2] >> 6
    hist[r * 16 + g * 4 + b] += 1
    const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
    gray[p] = y
  }
  const histSum = hist.reduce((a, b) => a + b, 0) || 1
  for (let i = 0; i < 64; i++) hist[i] /= histSum

  // 8x8 感知哈希
  const bits: number[] = []
  const avg = gray.reduce((a, b) => a + b, 0) / gray.length
  for (let by = 0; by < 8; by++) {
    for (let bx = 0; bx < 8; bx++) {
      let sum = 0
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          sum += gray[(by * 4 + y) * size + (bx * 4 + x)]
        }
      }
      bits.push(sum / 16 > avg ? 1 : 0)
    }
  }

  return { hist, bits }
}

/** 直方图余弦相似度 */
export function histSimilarity(a: number[], b: number[]): number {
  let dot = 0
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i]
  return dot
}

/** 汉明距离 → 相似度 */
export function hammingSimilarity(a: number[], b: number[]): number {
  let diff = 0
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++
  return 1 - diff / a.length
}

/**
 * 识别主流程
 */
export async function recognize(
  imageSrc: string,
  visualRefs: { birdId: string; hist: number[]; bits: number[] }[] = []
): Promise<RecognizeResult> {
  const start = performance.now()
  const model = await loadModel()
  const tf = tfLib!
  const img = await loadImage(imageSrc)
  const canvas = toCanvas(img)

  const logits = tf.tidy(() => {
    const tensor = tf.browser.fromPixels(canvas).toFloat()
    const normalized = tensor.div(127.5).sub(1)
    return model.predict(normalized.expandDims(0)) as import('@tensorflow/tfjs').Tensor
  })

  const raw = await logits.data()
  logits.dispose()
  const data = Array.from(raw as ArrayLike<number>)

  // softmax
  const max = Math.max(...data)
  const exps = data.map((v) => Math.exp(v - max))
  const sum = exps.reduce((a: number, b: number) => a + b, 0)
  const probs = exps.map((v) => v / sum)

  // 取 top-k
  const order = probs
    .map((p, index) => ({ p, index }))
    .sort((a, b) => b.p - a.p)
    .slice(0, 30)

  // 视觉特征
  const feats = extractFeatures(img)
  const visualScores = new Map<string, number>()
  if (visualRefs.length > 0) {
    for (const ref of visualRefs) {
      const hs = histSimilarity(feats.hist, ref.hist)
      const hm = hammingSimilarity(feats.bits, ref.bits)
      const score = 0.45 * hs + 0.55 * hm
      visualScores.set(ref.birdId, Math.max(visualScores.get(ref.birdId) ?? 0, score))
    }
  }

  // 视觉通道的绝对相似度天然偏高（任意两张自然生态照片都有相近的色调分布），
  // 因此需要「相对最强匹配」做归一化，得到有区分度的相对分。
  const visualRaw = [...visualScores.entries()].sort((a, b) => b[1] - a[1])
  const visualBest = visualRaw.length ? visualRaw[0][1] : 0
  // 归一化：以最强匹配为 1.0，减去一个基线，避免「人人都像」的候选挤占结果
  const VISUAL_FLOOR = 0.72
  const visualRel = new Map<string, number>()
  for (const [birdId, v] of visualRaw) {
    const rel = visualBest > 0 ? (v - VISUAL_FLOOR) / (1 - VISUAL_FLOOR) : 0
    visualRel.set(birdId, Math.max(0, Math.min(1, rel)))
  }
  // 相对分最高的若干个才值得作为独立候选
  const visualRanked = visualRaw
    .filter(([, v]) => v >= visualBest * 0.97)
    .slice(0, 6)
    .map(([birdId]) => [birdId, visualRel.get(birdId) ?? 0] as [string, number])

  // --- 模型通道 ---
  // 只保留 ImageNet 中确属「鸟类」的类别作为模型候选，
  // 避免把猫、狗、汽车等非鸟类类别的概率折算成不相关的鸟种。
  const birdPreds = order
    .filter(({ index }) => BIRD_CLASS_INDICES.has(index))
    .map(({ p, index }) => {
      const rawLabel = IMAGENET_CLASSES[index] ?? `class ${index}`
      const birdId = IMAGENET_TO_BIRD[index]
      // 温度锐化后归一到 0-100
      const modelScore = Math.pow(p, 0.45) * 100
      return {
        index,
        rawLabel,
        label: IMAGENET_LABEL_ZH[rawLabel] ?? rawLabel.split(',')[0],
        probability: p,
        birdId,
        modelScore,
      }
    })

  // 同一鸟种可能被多个 ImageNet 类别映射到，取其中最高分
  const modelByBird = new Map<string, (typeof birdPreds)[number]>()
  for (const pred of birdPreds) {
    if (!pred.birdId) continue
    const cur = modelByBird.get(pred.birdId)
    if (!cur || pred.modelScore > cur.modelScore) modelByBird.set(pred.birdId, pred)
  }

  // --- 融合 ---
  // 模型通道给出「属于哪个 ImageNet 鸟类类别 → 映射到哪个图鉴鸟种」，
  // 视觉通道给出「与图鉴插画的长得有多像」。
  // 两者融合时使用归一化后的视觉相对分，避免背景色调相似造成误判。
  const MODEL_W = 0.72
  const VISUAL_W = 0.28
  const predictions: Prediction[] = []

  for (const [birdId, m] of modelByBird) {
    const visual = visualRel.get(birdId) ?? 0
    const similarity =
      visual > 0 ? Math.min(99, m.modelScore * MODEL_W + visual * 100 * VISUAL_W) : m.modelScore
    predictions.push({
      index: m.index,
      rawLabel: m.rawLabel,
      label: m.label,
      probability: m.probability,
      birdId,
      similarity: Math.max(0, Math.min(99.5, similarity)),
      source: visual > 0.25 ? 'hybrid' : 'model',
    })
  }

  // 视觉通道独立候选：模型未覆盖、但视觉上高度接近的鸟种
  for (const [birdId, v] of visualRanked) {
    if (modelByBird.has(birdId)) continue
    if (v < 0.45) continue
    predictions.push({
      index: -1,
      rawLabel: 'visual-match',
      label: '视觉特征匹配',
      probability: v,
      birdId,
      similarity: Math.max(0, Math.min(62, 22 + v * 85)),
      source: 'visual',
    })
  }

  // 视觉通道对已有模型候选的加成：若某鸟种视觉匹配度显著高于其他候选，提升其排名
  if (visualRanked.length > 0) {
    const best = visualRanked[0]
    const idx = predictions.findIndex((p) => p.birdId === best[0])
    if (idx >= 0 && best[1] > 0.7) {
      const boost = predictions[idx].source === 'model' ? 8 : 0
      predictions[idx].similarity = Math.min(99.5, predictions[idx].similarity + boost)
      predictions[idx].source = 'hybrid'
    }
  }

  predictions.sort((a, b) => b.similarity - a.similarity)
  // 只保留最有参考价值的前 8 条
  const top = predictions.slice(0, 8)

  return {
    predictions: top,
    elapsedMs: Math.round(performance.now() - start),
    usedVisual: visualScores.size > 0,
  }
}

/** 生成用于缩略图的 dataURL */
export function makeThumbnail(src: string, max = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.naturalWidth * scale)
      canvas.height = Math.round(img.naturalHeight * scale)
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => reject(new Error('缩略图生成失败'))
    img.src = src
  })
}

/** Safari 能直接读、其余浏览器也能读的图片格式 */
export const SAFE_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/**
 * 把上传的文件统一转成 JPEG。
 *
 * 为什么要做这一步：
 *  - iPhone 相册里的照片默认是 HEIC/HEIF。除了 Safari 自身，
 *    绝大多数浏览器（以及 iOS 上某些走 blob URL 的路径）根本解码不了，
 *    直接会出现「图片加载失败」或上传后一片空白。
 *  - 在前端就转成 JPEG，后续预览、缩略图、云端识别全都只面对一种格式。
 *
 * 已经是安全格式的文件原样返回，避免无谓的重编码损耗。
 *
 * @returns 转码结果。ok=false 表示这个文件浏览器根本读不了，
 *          调用方应直接提示用户转换格式，而不是让它流到云端再报错。
 */
export async function normalizeToJpeg(file: File, maxSide = 2048): Promise<{
  file: File
  ok: boolean
}> {
  if (SAFE_IMAGE_TYPES.includes(file.type)) return { file, ok: true }

  const url = URL.createObjectURL(file)
  try {
    // 第一步：常规 <img> 解码
    let img: HTMLImageElement | null = null
    try {
      img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image()
        el.onload = () => resolve(el)
        el.onerror = () => reject(new Error('decode failed'))
        el.src = url
      })
    } catch {
      /* 继续尝试 createImageBitmap */
    }

    let w = 0
    let h = 0
    let draw: (ctx: CanvasRenderingContext2D) => void

    if (img && img.naturalWidth > 0) {
      w = img.naturalWidth
      h = img.naturalHeight
      draw = (ctx) => ctx.drawImage(img!, 0, 0, w, h)
    } else {
      // 第二步：createImageBitmap 兜底，对 blob 更宽容
      const blob = await file.arrayBuffer()
      const bmp = await createImageBitmap(new Blob([blob], { type: file.type }))
      w = bmp.width
      h = bmp.height
      draw = (ctx) => ctx.drawImage(bmp, 0, 0, w, h)
    }

    const scale = Math.min(1, maxSide / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w * scale))
    canvas.height = Math.max(1, Math.round(h * scale))
    draw(canvas.getContext('2d')!)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.9)
    )
    if (!blob) throw new Error('toBlob failed')

    const name = file.name.replace(/\.[^.]+$/, '') || 'photo'
    return { file: new File([blob], `${name}.jpg`, { type: 'image/jpeg' }), ok: true }
  } catch {
    return { file, ok: false }
  } finally {
    URL.revokeObjectURL(url)
  }
}
