import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Upload,
  X,
  Loader2,
  Sparkles,
  RefreshCw,
  Settings2,
  Cloud,
  Cpu,
  ShieldCheck,
  TriangleAlert,
  CheckCircle2,
  CircleCheck,
  Save,
  Camera,
  TrendingUp,
  KeyRound,
  Eye,
  EyeOff,
  Trash2,
  Images,
  RotateCcw,
} from 'lucide-react'
import { BIRDS } from '../data/birds'
import { SPOTS } from '../data/spots'
import {
  recognize,
  loadModel,
  getLoadState,
  extractFeatures,
  loadImage,
  makeThumbnail,
  normalizeToJpeg,
  type Prediction,
} from '../lib/recognizer'
import {
  PROVIDERS,
  loadCloudConfig,
  saveCloudConfig,
  recognizeWithCloud,
  testCloudConfig,
  explainNetworkError,
  validateApiKeyShape,
  type CloudConfig,
  type ProviderId,
} from '../lib/cloudVision'
import { useRecords } from '../hooks/useRecords'
import { useRecordToast } from '../components/RecordToast'
import { SEASON_COLOR, SEASON_LABEL } from '../data/types'

/** 单张图片的识别状态 */
type ItemStage = 'pending' | 'loading-model' | 'analyzing' | 'done' | 'error'

/** 统一的结果条目 */
interface Candidate {
  birdId: string
  similarity: number
  source: 'cloud' | 'model' | 'visual' | 'hybrid'
  /** 模型给出的原始名称（云端通道） */
  rawName?: string
  /** 识别依据 */
  reason?: string
}

/** 队列中的一张图片 */
interface PhotoItem {
  id: string
  fileName: string
  /** 预览用 objectURL（原图） */
  preview: string
  /** 保存记录用的压缩缩略图 dataURL */
  thumb: string
  stage: ItemStage
  candidates: Candidate[]
  selectedBirdId: string
  elapsed: number
  error: string
  saved: boolean
}

const MAX_FILES = 9
const MAX_SIZE = 15 * 1024 * 1024

let seqCounter = 0
const nextId = () => `p${Date.now().toString(36)}${(++seqCounter).toString(36)}`

export default function IdentifyPage() {
  const [items, setItems] = useState<PhotoItem[]>([])
  const [activeId, setActiveId] = useState<string>('')
  const [loadMsg, setLoadMsg] = useState('')
  const [dragging, setDragging] = useState(false)
  const [engine, setEngine] = useState<'cloud' | 'local'>('local')
  /** 拖动排序状态 */
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)

  // 云端配置
  const [cloudCfg, setCloudCfg] = useState<CloudConfig | null>(() => loadCloudConfig())
  const [showSettings, setShowSettings] = useState(false)

  // 记录表单
  const [locationName, setLocationName] = useState('')
  const [spotId, setSpotId] = useState('')
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [count, setCount] = useState(1)
  const [note, setNote] = useState('')

  const { addRecord } = useRecords()
  const { toast } = useRecordToast()
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const visualRefsRef = useRef<{ birdId: string; hist: number[]; bits: number[] }[]>([])
  /** 每张图的独立中止控制器，便于单独重试 */
  const abortMapRef = useRef<Map<string, AbortController>>(new Map())

  // 预计算图鉴插画的视觉特征（仅在本地模式使用）
  useEffect(() => {
    if (cloudCfg) return
    let cancelled = false
    ;(async () => {
      const refs: { birdId: string; hist: number[]; bits: number[] }[] = []
      for (const b of BIRDS) {
        try {
          const img = await loadImage(b.image)
          const f = extractFeatures(img)
          refs.push({ birdId: b.id, hist: f.hist, bits: f.bits })
        } catch {
          /* 跳过加载失败的图片 */
        }
        if (cancelled) return
      }
      visualRefsRef.current = refs
    })()
    return () => {
      cancelled = true
    }
  }, [cloudCfg])

  /* ---------------- 队列操作 ---------------- */

  const updateItem = useCallback((id: string, patch: Partial<PhotoItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)))
  }, [])

  /** 对单张图执行识别 */
  const recognizeItem = useCallback(
    async (id: string, previewUrl: string) => {
      abortMapRef.current.get(id)?.abort()
      const controller = new AbortController()
      abortMapRef.current.set(id, controller)

      const patch = (p: Partial<PhotoItem>) => updateItem(id, p)

      // ---------- 云端通道 ----------
      if (cloudCfg) {
        setEngine('cloud')
        patch({ stage: 'analyzing', candidates: [], error: '', elapsed: 0 })
        setLoadMsg('正在请求视觉大模型分析照片…')
        try {
          const result = await recognizeWithCloud(previewUrl, cloudCfg, controller.signal)
          if (controller.signal.aborted) return
          const list: Candidate[] = result.matches
            .filter((m) => m.birdId)
            .map((m) => ({
              birdId: m.birdId!,
              similarity: Math.round(m.confidence * 1000) / 10,
              source: 'cloud' as const,
              rawName: m.name,
              reason: m.reason,
            }))
          const outside = result.matches.filter((m) => !m.birdId)
          if (list.length === 0) {
            const names = outside.map((m) => m.name).join('、')
            patch({
              stage: 'error',
              elapsed: result.elapsedMs,
              error: offGuideMessage(names, result.matches.length > 0, result.note),
            })
            return
          }
          let warn = ''
          if (outside.length > 0 && outside[0].confidence > list[0].similarity / 100) {
            warn = `模型认为最可能是「${outside[0].name}」，但该物种暂未收录进本图鉴，下面给出的是图鉴内的相近候选。`
          }
          patch({
            stage: 'done',
            candidates: list,
            selectedBirdId: list[0].birdId,
            elapsed: result.elapsedMs,
            error: warn,
          })
          return
        } catch (e) {
          if (controller.signal.aborted) return
          if (e instanceof DOMException && e.name === 'AbortError') return
          const msg = explainNetworkError(cloudCfg.provider, e)
          patch({ stage: 'error', error: `云端识别失败：${msg}` })
          return
        }
      }

      // ---------- 本地通道 ----------
      setEngine('local')
      patch({ stage: 'loading-model', candidates: [], error: '', elapsed: 0 })
      setLoadMsg('正在下载识别模型（约 14 MB，仅首次需要）…')
      try {
        await loadModel()
        if (controller.signal.aborted) return
        setLoadMsg('模型已就绪，正在分析图像…')
        patch({ stage: 'analyzing' })
        const result = await recognize(previewUrl, visualRefsRef.current)
        if (controller.signal.aborted) return
        const list: Candidate[] = result.predictions
          .filter((p) => p.birdId)
          .map((p: Prediction) => ({
            birdId: p.birdId!,
            similarity: p.similarity,
            source: p.source,
          }))
        patch({
          stage: 'done',
          candidates: list,
          selectedBirdId: list[0]?.birdId ?? '',
          elapsed: result.elapsedMs,
        })
      } catch (e) {
        if (controller.signal.aborted) return
        patch({
          stage: 'error',
          error: e instanceof Error ? `识别失败：${e.message}` : '识别失败，请检查网络后重试',
        })
      }
    },
    [cloudCfg, updateItem]
  )

  /** 批量加入图片并按顺序逐张识别（串行，避免同时打满配额） */
  const addFiles = useCallback(
    async (files: File[]) => {
      const imgs = files.filter((f) => f.type.startsWith('image/'))
      if (imgs.length === 0) {
        toast('未添加图片', '请上传 JPG / PNG / WebP / HEIC 格式的图片')
        return
      }
      const accepted = imgs.filter((f) => f.size <= MAX_SIZE)
      const tooBig = imgs.length - accepted.length

      const room = MAX_FILES - items.length
      if (room <= 0) {
        toast('队列已满', `一次最多 ${MAX_FILES} 张，请先移除一些图片`)
        return
      }
      const use = accepted.slice(0, room)
      const overflow = accepted.length - use.length

      const created: PhotoItem[] = []
      let convertFailed = 0
      for (const f of use) {
        // iPhone 相册里的照片默认是 HEIC，Safari 之外的浏览器基本读不了，
        // 先在本地转成 JPEG，后续所有环节都只处理 JPEG。
        const { file, ok } = await normalizeToJpeg(f)
        if (!ok) {
          // 转码失败：直接在这一项上给出明确原因，而不是让它走到云端再报「连不上」
          convertFailed++
          created.push({
            id: nextId(),
            fileName: f.name,
            preview: URL.createObjectURL(f),
            thumb: URL.createObjectURL(f),
            stage: 'error',
            candidates: [],
            selectedBirdId: '',
            elapsed: 0,
            error:
              '图片格式无法读取。' +
              'iPhone 相册里的照片默认是 HEIC 格式，当前浏览器无法解码。' +
              '请在相册里把图片「转换为 JPEG」后再上传，或先用其他 App 导出为 JPG。',
            saved: false,
          })
          continue
        }
        const url = URL.createObjectURL(file)
        let t = url
        try {
          t = await makeThumbnail(url)
        } catch {
          /* 缩略图失败时回退原图 */
        }
        created.push({
          id: nextId(),
          fileName: file.name,
          preview: url,
          thumb: t,
          stage: 'pending',
          candidates: [],
          selectedBirdId: '',
          elapsed: 0,
          error: '',
          saved: false,
        })
      }

      setItems((prev) => [...prev, ...created])
      if (created.length > 0) setActiveId(created[0].id)

      if (tooBig > 0) toast('部分图片已跳过', `${tooBig} 张图片超过 15MB`)
      if (overflow > 0) toast('超出数量上限', `已忽略多余的 ${overflow} 张`)
      if (convertFailed > 0) {
        toast(
          '部分图片无法读取',
          `${convertFailed} 张图片格式不受支持（可能是 HEIC），请转换为 JPEG 后重试`
        )
      }

      // 串行识别：一次一张，避免本地模型并发争抢或云端限流
      // 注意跳过已标记为 error 的项（比如转码失败的 HEIC），
      // 否则会用原始文件再跑一遍识别，把上面给出的友好提示覆盖掉
      for (const it of created) {
        if (it.stage === 'error') continue
        // eslint-disable-next-line no-await-in-loop
        await recognizeItem(it.id, it.preview)
      }
    },
    [items.length, recognizeItem, toast]
  )

  const removeItem = (id: string) => {
    abortMapRef.current.get(id)?.abort()
    abortMapRef.current.delete(id)
    setItems((prev) => {
      const idx = prev.findIndex((x) => x.id === id)
      const next = prev.filter((x) => x.id !== id)
      if (id === activeId) {
        const fallback = next[Math.min(idx, next.length - 1)]
        setActiveId(fallback?.id ?? '')
      }
      const target = prev.find((x) => x.id === id)
      if (target) URL.revokeObjectURL(target.preview)
      return next
    })
  }

  const retryItem = (it: PhotoItem) => {
    void recognizeItem(it.id, it.preview)
  }

  const clearAll = () => {
    abortMapRef.current.forEach((c) => c.abort())
    abortMapRef.current.clear()
    items.forEach((it) => URL.revokeObjectURL(it.preview))
    setItems([])
    setActiveId('')
    setNote('')
    setCount(1)
    if (inputRef.current) inputRef.current.value = ''
  }

  /** 拖动排序：调整进入图鉴记录的先后顺序 */
  const moveItem = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0) return
    setItems((prev) => {
      const next = [...prev]
      const [m] = next.splice(from, 1)
      next.splice(to, 0, m)
      return next
    })
  }

  /* ---------------- 派生数据 ---------------- */

  const birdMap = useMemo(() => new Map(BIRDS.map((b) => [b.id, b])), [])
  const active = items.find((it) => it.id === activeId) ?? items[0]

  const shown = useMemo(() => {
    if (!active) return []
    return active.candidates
      .filter((c) => birdMap.has(c.birdId))
      .slice(0, 6)
      .map((c) => ({ ...c, bird: birdMap.get(c.birdId)! }))
  }, [active, birdMap])

  const selectedBird = active?.selectedBirdId ? birdMap.get(active.selectedBirdId) : undefined

  const stats = useMemo(() => {
    const done = items.filter((i) => i.stage === 'done')
    return {
      total: items.length,
      done: done.length,
      running: items.filter((i) => i.stage === 'analyzing' || i.stage === 'loading-model').length,
      error: items.filter((i) => i.stage === 'error').length,
      saved: items.filter((i) => i.saved).length,
      unsavedDone: done.filter((i) => !i.saved).length,
    }
  }, [items])

  /* ---------------- 保存记录 ---------------- */

  const buildRecord = (it: PhotoItem, birdId?: string) => {
    const id = birdId ?? it.selectedBirdId
    const bird = id ? birdMap.get(id) : undefined
    if (!bird) return null
    const pred = it.candidates.find((c) => c.birdId === bird.id)
    return {
      birdId: bird.id,
      birdName: bird.name,
      scientific: bird.scientific,
      confidence: Math.round(pred?.similarity ?? 0),
      candidates: it.candidates
        .filter((c) => birdMap.has(c.birdId))
        .slice(0, 6)
        .map((c) => {
          const b = birdMap.get(c.birdId)!
          return { id: b.id, name: b.name, scientific: b.scientific, score: Math.round(c.similarity) }
        }),
      photo: it.thumb,
      locationName: locationName.trim() || '未填写地点',
      spotId: spotId || undefined,
      date,
      count,
      note: note.trim(),
      bird,
      similarity: Math.round(pred?.similarity ?? 0),
    }
  }

  const saveOne = (it: PhotoItem) => {
    const rec = buildRecord(it)
    if (!rec) return false
    const { bird, similarity, ...payload } = rec
    addRecord(payload)
    updateItem(it.id, { saved: true })
    toast('已保存观鸟记录', `${bird.name} · ${date} · 相似度 ${similarity}%`)
    return true
  }

  /** 批量保存：按队列顺序逐张保存，地点/日期/备注共用表单值 */
  const saveAll = () => {
    const targets = items.filter((it) => it.stage === 'done' && !it.saved && it.selectedBirdId)
    if (targets.length === 0) {
      toast('没有可保存的结果', '请先完成识别')
      return
    }
    const names: string[] = []
    for (const it of targets) {
      const rec = buildRecord(it)
      if (!rec) continue
      const { bird, similarity, ...payload } = rec
      addRecord(payload)
      names.push(bird.name)
    }
    if (names.length > 0) {
      const ids = new Set(targets.map((t) => t.id))
      setItems((prev) => prev.map((it) => (ids.has(it.id) ? { ...it, saved: true } : it)))
      toast(
        `已保存 ${names.length} 条记录`,
        names.length > 3 ? `${names.slice(0, 3).join('、')} 等` : names.join('、')
      )
    }
  }

  const applyCloudCfg = (cfg: CloudConfig | null) => {
    setCloudCfg(cfg)
    saveCloudConfig(cfg)
    setShowSettings(false)
    // 切换引擎后清空结果，避免新旧引擎结果混杂
    setItems((prev) =>
      prev.map((it) => ({
        ...it,
        stage: 'pending' as ItemStage,
        candidates: [],
        selectedBirdId: '',
        error: '',
        elapsed: 0,
        saved: false,
      }))
    )
  }

  const engineLabel = cloudCfg ? `云端 · ${providerName(cloudCfg.provider)}` : '本地 · MobileNetV2'

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="animate-fade-in">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-forest-600">
          AI Identify
        </p>
        <h1 className="section-title mt-1">上传照片，AI 帮你认鸟</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-500">
          支持一次上传多张照片，逐张识别、逐张保存。接入视觉大模型后能认出具体鸟种并说明识别依据；
          未配置 API Key 时自动使用浏览器本地模型。
        </p>
      </header>

      {/* 引擎选择条 */}
      <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3">
        <span className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
          {cloudCfg ? (
            <Cloud className="h-4 w-4 text-forest-600" />
          ) : (
            <Cpu className="h-4 w-4 text-stone-400" />
          )}
          当前引擎
        </span>
        <span
          className={`chip ${
            cloudCfg
              ? 'border-forest-200 bg-forest-50 text-forest-700'
              : 'border-stone-200 bg-stone-50 text-stone-600'
          }`}
        >
          {engineLabel}
        </span>
        {cloudCfg && (
          <span className="truncate text-xs text-stone-400">{cloudCfg.model}</span>
        )}
        <button
          onClick={() => setShowSettings((v) => !v)}
          className="ml-auto flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 transition hover:border-forest-300 hover:text-forest-700"
        >
          <Settings2 className="h-3.5 w-3.5" />
          {cloudCfg ? '识别设置' : '启用高精度识别'}
        </button>
      </div>

      {showSettings && (
        <CloudSettings
          current={cloudCfg}
          onSave={applyCloudCfg}
          onClose={() => setShowSettings(false)}
        />
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.15fr]">
        {/* 左：上传区 */}
        <div>
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              const fs = Array.from(e.dataTransfer.files ?? [])
              if (fs.length > 0) void addFiles(fs)
            }}
            className={`relative overflow-hidden rounded-2xl border-2 border-dashed transition ${
              dragging
                ? 'border-forest-500 bg-forest-50'
                : items.length > 0
                  ? 'border-stone-200 bg-stone-100'
                  : 'border-stone-300 bg-white hover:border-forest-400'
            }`}
          >
            {active ? (
              <div className="relative">
                <img
                  src={active.preview}
                  alt={active.fileName}
                  className="aspect-[4/3] w-full object-cover"
                />
                <button
                  onClick={() => removeItem(active.id)}
                  className="absolute right-3 top-3 rounded-lg bg-white/90 p-1.5 text-stone-700 shadow-sm transition hover:bg-white"
                  aria-label="移除这张"
                >
                  <X className="h-4 w-4" />
                </button>
                {stats.total > 1 && (
                  <span className="absolute left-3 top-3 rounded-lg bg-black/55 px-2 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                    第 {items.findIndex((x) => x.id === active.id) + 1} / {stats.total} 张
                  </span>
                )}
                {(active.stage === 'loading-model' || active.stage === 'analyzing') && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/45 backdrop-blur-sm">
                    <Loader2 className="h-8 w-8 animate-spin text-white" />
                    <p className="px-6 text-center text-sm font-medium text-white">
                      {loadMsg || '分析中…'}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={() => inputRef.current?.click()}
                className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 px-6 text-center"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-forest-50 text-forest-600">
                  <Images className="h-6 w-6" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-stone-800">
                    点击选择照片，或拖拽到此处
                  </span>
                  <span className="mt-1 block text-xs text-stone-400">
                    支持一次选多张 · JPG / PNG / WebP · 单张最大 15MB · 最多 {MAX_FILES} 张
                  </span>
                </span>
              </button>
            )}
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const fs = Array.from(e.target.files ?? [])
                if (fs.length > 0) void addFiles(fs)
                e.target.value = ''
              }}
            />
          </div>

          {items.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button onClick={() => inputRef.current?.click()} className="btn-secondary">
                <Upload className="h-4 w-4" />
                继续添加
              </button>
              {active && (active.stage === 'done' || active.stage === 'error') && (
                <button onClick={() => retryItem(active)} className="btn-secondary">
                  <Sparkles className="h-4 w-4" />
                  识别这张
                </button>
              )}
              <button
                onClick={clearAll}
                className="ml-auto flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-stone-500 transition hover:bg-stone-100 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
                清空队列
              </button>
            </div>
          )}

          {/* 缩略图队列 */}
          {items.length > 0 && (
            <div className="mt-4 rounded-xl border border-stone-200 bg-white p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                  <Images className="h-3.5 w-3.5 text-stone-400" />
                  识别队列
                  <span className="font-normal text-stone-400">
                    {stats.done}/{stats.total} 已完成
                  </span>
                </span>
                <span className="text-[11px] text-stone-400">拖动缩略图可调整顺序</span>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {items.map((it, i) => {
                  const bird = it.selectedBirdId ? birdMap.get(it.selectedBirdId) : undefined
                  const isActive = it.id === active?.id
                  return (
                    <div
                      key={it.id}
                      draggable
                      onDragStart={() => setDragIndex(i)}
                      onDragOver={(e) => {
                        e.preventDefault()
                        setOverIndex(i)
                      }}
                      onDragEnd={() => {
                        setDragIndex(null)
                        setOverIndex(null)
                      }}
                      onDrop={(e) => {
                        e.preventDefault()
                        if (dragIndex !== null) moveItem(dragIndex, i)
                        setDragIndex(null)
                        setOverIndex(null)
                      }}
                      onClick={() => setActiveId(it.id)}
                      className={`group relative h-[74px] w-[74px] cursor-pointer overflow-hidden rounded-lg border-2 transition ${
                        isActive
                          ? 'border-forest-500 ring-2 ring-forest-200'
                          : overIndex === i && dragIndex !== null
                            ? 'border-forest-400'
                            : 'border-stone-200 hover:border-forest-300'
                      }`}
                      title={it.fileName}
                    >
                      <img
                        src={it.thumb}
                        alt={it.fileName}
                        className="h-full w-full object-cover"
                        draggable={false}
                      />
                      <span className="absolute left-0.5 top-0.5 rounded bg-black/55 px-1 text-[10px] font-semibold text-white">
                        {i + 1}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          removeItem(it.id)
                        }}
                        className="absolute right-0.5 top-0.5 hidden rounded bg-black/55 p-0.5 text-white group-hover:block"
                        aria-label="移除"
                      >
                        <X className="h-3 w-3" />
                      </button>
                      <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1 py-0.5 text-center text-[9px] leading-tight text-white">
                        {(it.stage === 'loading-model' || it.stage === 'analyzing') && '识别中…'}
                        {it.stage === 'pending' && '排队中'}
                        {it.stage === 'error' && '失败'}
                        {it.stage === 'done' && (
                          <span className="inline-flex items-center gap-0.5">
                            {it.saved && '✓ '}
                            {bird?.name ?? '无结果'}
                          </span>
                        )}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {items.length === 0 && !cloudCfg && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
              <div className="flex items-start gap-2.5">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p className="text-xs leading-relaxed text-amber-900">
                  <strong className="font-semibold">当前为本地模式：</strong>
                  本地模型只认识 ImageNet 中约 60 个鸟类类别，对华南鸟类覆盖有限，
                  识别效果一般。<strong>建议点右上角「启用高精度识别」</strong>
                  ，填入任一家视觉大模型的 API Key，识别准确率会明显提高。
                </p>
              </div>
            </div>
          )}

          <div className="mt-4 rounded-xl border border-forest-200 bg-forest-50/60 p-3.5">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" />
              <p className="text-xs leading-relaxed text-forest-800">
                <strong className="font-semibold">隐私说明：</strong>
                {cloudCfg
                  ? '照片会直接发送给你所配置的大模型服务商用于识别，不经过本站任何服务器；API Key 仅保存在你的浏览器本地。'
                  : '模型文件与图像处理全部发生在你的浏览器内，照片不会离开设备。'}{' '}
                只有你主动点击保存时，缩略图才会连同记录一起存入本机浏览器。
              </p>
            </div>
          </div>

          {items.length === 0 && (
            <div className="mt-4 rounded-xl border border-stone-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-stone-900">拍摄小贴士</h3>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-stone-500">
                <li>· 让鸟占据画面 1/3 以上，避免背景过于复杂</li>
                <li>· 尽量保留喙、翅、尾等关键识别特征</li>
                <li>· 逆光时点击对焦主体再拍摄，避免过曝</li>
                <li>· 尽量使用原始照片，未压缩的识别效果更好</li>
              </ul>
            </div>
          )}
        </div>

        {/* 右：结果 */}
        <div>
          {items.length === 0 && (
            <div className="flex h-full min-h-[20rem] flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-stone-100 text-3xl">
                🪶
              </span>
              <p className="mt-4 text-sm font-medium text-stone-600">等待上传照片</p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-stone-400">
                可以一次选择多张照片，系统会逐张识别。点击左侧缩略图切换查看每张的结果。
              </p>
            </div>
          )}

          {active && active.stage === 'pending' && (
            <div className="flex h-full min-h-[20rem] flex-col items-center justify-center rounded-2xl border border-stone-200 bg-white p-8 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-stone-400">
                <Images className="h-6 w-6" />
              </span>
              <p className="mt-4 text-sm font-medium text-stone-600">排队中</p>
              <p className="mt-1.5 text-xs text-stone-400">前面的照片识别完成后会自动开始</p>
            </div>
          )}

          {active && active.stage === 'loading-model' && (
            <div className="flex h-full min-h-[20rem] flex-col items-center justify-center rounded-2xl border border-stone-200 bg-white p-8 text-center">
              <Loader2 className="h-10 w-10 animate-spin text-forest-600" />
              <p className="mt-4 text-sm font-medium text-stone-700">{loadMsg}</p>
              <p className="mt-1.5 text-xs text-stone-400">
                首次使用需下载约 14MB 模型，之后会命中浏览器缓存
              </p>
            </div>
          )}

          {active && active.stage === 'analyzing' && (
            <div className="flex h-full min-h-[20rem] flex-col items-center justify-center rounded-2xl border border-stone-200 bg-white p-8 text-center">
              <span className="relative flex h-14 w-14 items-center justify-center">
                <span className="absolute inset-0 animate-ping rounded-full bg-forest-200/60" />
                <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-forest-600 text-white">
                  {engine === 'cloud' ? (
                    <Cloud className="h-5 w-5" />
                  ) : (
                    <Cpu className="h-5 w-5" />
                  )}
                </span>
              </span>
              <p className="mt-4 text-sm font-medium text-stone-700">{loadMsg}</p>
              <p className="mt-1.5 text-xs text-stone-400">
                {engine === 'cloud'
                  ? '视觉大模型正在观察羽毛颜色、喙形、体型与生境…'
                  : '本地模型正在推理…'}
              </p>
              {stats.total > 1 && (
                <p className="mt-2 text-[11px] text-stone-400">
                  队列进度 {stats.done + 1} / {stats.total}
                </p>
              )}
            </div>
          )}

          {active?.stage === 'done' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-stone-200 bg-white p-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-base font-bold text-stone-900">
                    识别结果
                  </h3>
                  <span className="flex items-center gap-2 text-xs text-stone-400">
                    <span className="chip border-stone-200 bg-stone-50 text-stone-500">
                      {engine === 'cloud' ? '云端大模型' : '本地模型'}
                    </span>
                    {active.elapsed} ms
                  </span>
                </div>

                {active.error && (
                  <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
                    {active.error}
                  </p>
                )}

                {shown.length === 0 ? (
                  <div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm leading-relaxed text-amber-800">
                    没有在图鉴中找到明确对应的鸟种。你可以到图鉴中手动选择后添加到记录。
                  </div>
                ) : (
                  <ul className="mt-4 space-y-2.5">
                    {shown.map((c, i) => {
                      const isSel = active.selectedBirdId === c.bird.id
                      return (
                        <li key={c.bird.id}>
                          <button
                            onClick={() => {
                              updateItem(active.id, { selectedBirdId: c.bird.id, saved: false })
                            }}
                            className={`w-full rounded-xl border p-2.5 text-left transition ${
                              isSel
                                ? 'border-forest-500 bg-forest-50 ring-1 ring-forest-300'
                                : 'border-stone-200 hover:border-forest-300 hover:bg-stone-50'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span className="relative shrink-0">
                                <img
                                  src={c.bird.image}
                                  alt={c.bird.name}
                                  className="h-12 w-12 rounded-lg object-cover"
                                />
                                {i === 0 && (
                                  <span className="absolute -left-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-forest-600 text-[10px] font-bold text-white">
                                    1
                                  </span>
                                )}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex items-baseline gap-2">
                                  <span className="truncate text-sm font-semibold text-stone-800">
                                    {c.bird.name}
                                  </span>
                                  <span className="truncate text-xs italic text-stone-400">
                                    {c.bird.scientific}
                                  </span>
                                </span>
                                <span className="mt-1 flex items-center gap-2">
                                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100">
                                    <span
                                      className="block h-full rounded-full bg-gradient-to-r from-forest-400 to-forest-600"
                                      style={{ width: `${Math.min(100, c.similarity)}%` }}
                                    />
                                  </span>
                                  <span className="w-11 shrink-0 text-right text-xs font-semibold tabular-nums text-forest-700">
                                    {c.similarity.toFixed(1)}%
                                  </span>
                                </span>
                                <span className="mt-1 flex flex-wrap gap-1">
                                  <span
                                    className={`chip ${SEASON_COLOR[c.bird.distribution.sz]}`}
                                  >
                                    {SEASON_LABEL[c.bird.distribution.sz]}
                                  </span>
                                  {c.source === 'hybrid' && (
                                    <span className="chip border-violet-200 bg-violet-50 text-violet-700">
                                      模型 + 视觉
                                    </span>
                                  )}
                                  {c.source === 'visual' && (
                                    <span className="chip border-sky-200 bg-sky-50 text-sky-700">
                                      仅视觉
                                    </span>
                                  )}
                                </span>
                              </span>
                            </div>
                            {c.reason && (
                              <p className="mt-2 rounded-lg bg-stone-50 px-2.5 py-1.5 text-[11px] leading-relaxed text-stone-600">
                                <span className="font-medium text-stone-500">识别依据：</span>
                                {c.reason}
                              </p>
                            )}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>

              {/* 记录表单 */}
              {selectedBird && (
                <div className="rounded-2xl border border-stone-200 bg-white p-5">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-forest-600" />
                    <h3 className="font-serif text-base font-bold text-stone-900">
                      确认并保存观鸟记录
                    </h3>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-stone-400">
                    地点、日期、数量与备注会套用到这张照片的保存操作；批量保存时同样共用这组信息。
                  </p>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="label">选择观鸟点</label>
                      <select
                        value={spotId}
                        onChange={(e) => {
                          setSpotId(e.target.value)
                          const spot = SPOTS.find((s) => s.id === e.target.value)
                          if (spot) setLocationName(spot.name)
                        }}
                        className="input"
                      >
                        <option value="">不关联 / 手动填写</option>
                        {SPOTS.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.region} · {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="label">地点名称</label>
                      <input
                        value={locationName}
                        onChange={(e) => setLocationName(e.target.value)}
                        placeholder="例如：深圳湾红树林 / 米埔观鸟屋"
                        className="input"
                      />
                    </div>

                    <div>
                      <label className="label">观察日期</label>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="input"
                      />
                    </div>

                    <div>
                      <label className="label">数量</label>
                      <input
                        type="number"
                        min={1}
                        value={count}
                        onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
                        className="input"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="label">备注（可选）</label>
                      <textarea
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        rows={2}
                        placeholder="行为、位置、环境等细节……"
                        className="input resize-none"
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      onClick={() => saveOne(active)}
                      disabled={active.saved}
                      className="btn-primary flex-1 whitespace-nowrap"
                    >
                      <Save className="h-4 w-4" />
                      {active.saved ? '已保存 ✓' : '保存这张'}
                    </button>
                    {stats.unsavedDone > 1 && (
                      <button onClick={saveAll} className="btn-secondary">
                        <Images className="h-4 w-4" />
                        全部保存（{stats.unsavedDone}）
                      </button>
                    )}
                    <Link to="/records" className="btn-secondary">
                      查看我的记录
                    </Link>
                    <Link
                      to={`/encyclopedia/${selectedBird.id}`}
                      className="btn-secondary"
                    >
                      <TrendingUp className="h-4 w-4" />
                      图鉴详情
                    </Link>
                  </div>

                  {active.saved && (
                    <button
                      onClick={() => navigate('/records')}
                      className="btn-primary mt-2 w-full"
                    >
                      <Camera className="h-4 w-4" />
                      前往我的观鸟记录
                    </button>
                  )}
                </div>
              )}

              {/* 批量进度条 */}
              {stats.total > 1 && (
                <div className="rounded-2xl border border-stone-200 bg-white px-5 py-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-700">
                      本批共 {stats.total} 张 · 已识别 {stats.done} · 已保存 {stats.saved}
                      {stats.error > 0 && ` · 失败 ${stats.error}`}
                    </span>
                    {stats.unsavedDone > 0 && (
                      <button
                        onClick={saveAll}
                        className="font-medium text-forest-700 hover:underline"
                      >
                        全部保存 {stats.unsavedDone} 条
                      </button>
                    )}
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-forest-400 to-forest-600 transition-all"
                      style={{ width: `${(stats.done / stats.total) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {active?.stage === 'error' && (
            <div className="flex h-full min-h-[20rem] flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/50 p-8 text-center">
              <span className="text-3xl">⚠️</span>
              <p className="mt-3 text-sm font-medium text-rose-800">这张照片识别未成功</p>
              <p className="mt-1.5 max-w-sm whitespace-pre-line text-xs leading-relaxed text-rose-700">
                {active.error}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button onClick={() => retryItem(active)} className="btn-primary">
                  <RefreshCw className="h-4 w-4" />
                  重试这张
                </button>
                {stats.error > 0 && stats.error < stats.total && (
                  <button
                    onClick={() => {
                      const failed = items.filter((i) => i.stage === 'error')
                      failed.forEach((f) => retryItem(f))
                    }}
                    className="btn-secondary"
                  >
                    <RotateCcw className="h-4 w-4" />
                    全部重试（{stats.error}）
                  </button>
                )}
                {cloudCfg && (
                  <button onClick={() => setShowSettings(true)} className="btn-secondary">
                    <Settings2 className="h-4 w-4" />
                    检查设置
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <EngineStatus cloudCfg={cloudCfg} />
    </div>
  )
}

function providerName(p: ProviderId) {
  return PROVIDERS.find((x) => x.id === p)?.name ?? p
}

function offGuideMessage(names: string, hadResult: boolean, note?: string): string {
  if (!hadResult) {
    // 模型自己说了「画面中未见鸟类」，就如实转述，别让用户以为是故障
    if (note && note !== '__PARSE_FAILED__') {
      return `模型没有在照片中识别出鸟类（模型说明：${note}）。\n请确认照片中确实有鸟，或换一张更清晰、主体更大的照片。`
    }
    return '模型没有在照片中识别出鸟类。\n请确认照片中确实有鸟，或换一张更清晰、主体更大的照片。'
  }
  return `模型识别结果为「${names}」，但该物种暂未收录进本图鉴（目前收录 ${BIRDS.length} 种华南常见鸟）。\n你可以换一张照片，或先在图鉴中按形态特征手动查找。`
}

/* ---------------- 设置面板 ---------------- */

/* ---------------- 设置面板 ---------------- */

function CloudSettings({
  current,
  onSave,
  onClose,
}: {
  current: CloudConfig | null
  onSave: (c: CloudConfig | null) => void
  onClose: () => void
}) {
  const [provider, setProvider] = useState<ProviderId>(current?.provider ?? 'qwen')
  const preset = PROVIDERS.find((p) => p.id === provider)!
  const [baseUrl, setBaseUrl] = useState(current?.baseUrl ?? preset.baseUrl)
  const [model, setModel] = useState(current?.model ?? preset.model)
  const [apiKey, setApiKey] = useState(current?.apiKey ?? '')
  const [showKey, setShowKey] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testMsg, setTestMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const switchProvider = (id: ProviderId) => {
    const p = PROVIDERS.find((x) => x.id === id)!
    setProvider(id)
    setBaseUrl(p.baseUrl)
    setModel(p.model)
    setTestMsg(null)
  }

  const build = (): CloudConfig => ({
    provider,
    baseUrl: baseUrl.trim(),
    model: model.trim(),
    apiKey: apiKey.trim(),
    protocol: preset.protocol,
  })

  const canSave = baseUrl.trim() && model.trim() && apiKey.trim()

  // 密钥格式实时提示（仅在填了内容后提示，避免一上来就报错）
  const keyHint = apiKey.trim() ? validateApiKeyShape(provider, apiKey) : null

  const doTest = async () => {
    setTesting(true)
    setTestMsg(null)
    try {
      const shapeErr = validateApiKeyShape(provider, apiKey)
      if (shapeErr) {
        setTestMsg({ ok: false, text: shapeErr })
        return
      }
      const msg = await testCloudConfig(build())
      setTestMsg({ ok: true, text: msg })
    } catch (e) {
      setTestMsg({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="mt-4 rounded-2xl border border-forest-200 bg-white p-5">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="font-serif text-base font-bold text-stone-900">
            高精度识别设置
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-stone-500">
            选择一家视觉大模型服务商，填入你的 API Key。密钥只保存在本机浏览器，
            不会上传到本站服务器。
          </p>
        </div>
        <button onClick={onClose} className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4">
        <label className="label">服务商</label>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {PROVIDERS.map((p) => (
            <button
              key={p.id}
              onClick={() => switchProvider(p.id)}
              className={`rounded-xl border p-3 text-left transition ${
                provider === p.id
                  ? 'border-forest-500 bg-forest-50 ring-1 ring-forest-300'
                  : 'border-stone-200 hover:border-forest-300'
              }`}
            >
              <span className="block text-sm font-semibold text-stone-800">{p.name}</span>
              <span className="mt-0.5 block text-[11px] leading-snug text-stone-500">
                {p.note}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">模型名称</label>
          <input
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="例如 qwen-vl-max"
            className="input"
            list="cloud-model-options"
          />
          <datalist id="cloud-model-options">
            {(preset.models ?? []).map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          {preset.models && preset.models.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {preset.models.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModel(m)}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] transition ${
                    model === m
                      ? 'border-forest-500 bg-forest-50 text-forest-700'
                      : 'border-stone-200 text-stone-500 hover:border-forest-300 hover:text-forest-600'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          <label className="label">接口地址（Base URL）</label>
          <input
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://..."
            className="input"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="label">
            API Key
            {preset.keyUrl && (
              <a
                href={preset.keyUrl}
                target="_blank"
                rel="noreferrer"
                className="ml-2 text-[11px] font-normal text-forest-600 underline decoration-dotted"
              >
                去申请
              </a>
            )}
          </label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type={showKey ? 'text' : 'password'}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={provider === 'zhipu' ? 'id.secret' : 'sk-...'}
              autoComplete="off"
              className="input pl-9 pr-10"
            />
            <button
              onClick={() => setShowKey((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-stone-400 hover:bg-stone-100"
              aria-label={showKey ? '隐藏' : '显示'}
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {apiKey.trim() && keyHint && (
            <p className="mt-1.5 text-[11px] leading-relaxed text-amber-700">{keyHint}</p>
          )}
          {!apiKey.trim() && provider === 'zhipu' && (
            <p className="mt-1.5 text-[11px] leading-relaxed text-stone-400">
              智谱密钥形如 <code className="text-stone-500">id.secret</code>（中间有一个英文句点），
              请完整复制，末尾 4 位是 id。
            </p>
          )}
          {!apiKey.trim() && provider === 'moonshot' && (
            <p className="mt-1.5 text-[11px] leading-relaxed text-stone-400">
              Kimi 密钥以 <code className="text-stone-500">sk-</code> 开头，与项目 ID 不同；
              按量计费、无免费额度，识别一张图约几分钱。
            </p>
          )}
        </div>
      </div>

      {testMsg && (
        <div
          className={`mt-3 flex items-start gap-2 rounded-xl p-3 text-xs leading-relaxed ${
            testMsg.ok
              ? 'border border-forest-200 bg-forest-50 text-forest-800'
              : 'border border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {testMsg.ok ? (
            <CircleCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          ) : (
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          )}
          <span className="break-all whitespace-pre-line">{testMsg.text}</span>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          onClick={() => void doTest()}
          disabled={!canSave || testing}
          className="btn-secondary"
        >
          {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          测试连接
        </button>
        <button
          onClick={() => onSave(build())}
          disabled={!canSave}
          className="btn-primary"
        >
          <CircleCheck className="h-4 w-4" />
          保存并启用
        </button>
        {current && (
          <button onClick={() => onSave(null)} className="btn-secondary ml-auto">
            关闭云端，改用本地模型
          </button>
        )}
      </div>
    </div>
  )
}

/* ---------------- 引擎状态条 ---------------- */

function EngineStatus({ cloudCfg }: { cloudCfg: CloudConfig | null }) {
  const state = getLoadState()
  if (cloudCfg) {
    return (
      <div className="mt-8 rounded-xl border border-stone-200 bg-white px-4 py-3 text-xs text-stone-400">
        识别引擎：云端视觉大模型 · {providerName(cloudCfg.provider)} · {cloudCfg.model} ·
        图鉴收录 {BIRDS.length} 种 · 共 {SPOTS.length} 个观鸟点
      </div>
    )
  }
  return (
    <div className="mt-8 rounded-xl border border-stone-200 bg-white px-4 py-3 text-xs text-stone-400">
      识别引擎：TensorFlow.js {state.state === 'ready' ? '· 模型已缓存' : '· 模型按需加载'} ·
      MobileNetV2 / ImageNet-1000 · 图鉴收录 {BIRDS.length} 种 · 共 {SPOTS.length} 个观鸟点
    </div>
  )
}
