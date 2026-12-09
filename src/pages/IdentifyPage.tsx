import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Upload,
  Sparkles,
  Loader2,
  CheckCircle2,
  Camera,
  X,
  RefreshCw,
  Save,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react'
import { BIRDS } from '../data/birds'
import { SPOTS } from '../data/spots'
import {
  extractFeatures,
  loadImage,
  makeThumbnail,
  recognize,
  loadModel,
  getLoadState,
  type Prediction,
} from '../lib/recognizer'
import { useRecords } from '../hooks/useRecords'
import { useRecordToast } from '../components/RecordToast'
import { SEASON_COLOR, SEASON_LABEL } from '../data/types'

type Stage = 'idle' | 'loading-model' | 'analyzing' | 'done' | 'error'

export default function IdentifyPage() {
  const [stage, setStage] = useState<Stage>('idle')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string>('')
  const [thumb, setThumb] = useState<string>('')
  const [predictions, setPredictions] = useState<Prediction[]>([])
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState<string>('')
  const [selectedBirdId, setSelectedBirdId] = useState<string>('')
  const [saved, setSaved] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [loadMsg, setLoadMsg] = useState('')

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

  // 预计算图鉴插画的视觉特征，用于视觉相似度匹配
  useEffect(() => {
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
  }, [])

  // 识别指定文件；用递增的请求序号丢弃过期结果，避免快速换图时结果错位
  const reqIdRef = useRef(0)
  const runRecognitionFor = useCallback(
    async (targetUrl: string) => {
      const reqId = ++reqIdRef.current
      setStage('loading-model')
      setError('')
      setLoadMsg('正在下载识别模型（约 14 MB，仅首次需要）…')
      try {
        await loadModel()
        if (reqId !== reqIdRef.current) return
        setLoadMsg('模型已就绪，正在分析图像…')
        setStage('analyzing')
        const result = await recognize(targetUrl, visualRefsRef.current)
        if (reqId !== reqIdRef.current) return
        setPredictions(result.predictions)
        setElapsed(result.elapsedMs)
        const mapped = result.predictions.find((p) => p.birdId)
        if (mapped?.birdId) setSelectedBirdId(mapped.birdId)
        setStage('done')
      } catch (e) {
        if (reqId !== reqIdRef.current) return
        setError(
          e instanceof Error
            ? `识别失败：${e.message}`
            : '识别失败，请检查网络后重试'
        )
        setStage('error')
      }
    },
    []
  )

  const handleFile = useCallback(
    async (f: File) => {
      if (!f.type.startsWith('image/')) {
        setError('请上传图片文件（JPG / PNG / WebP）')
        return
      }
      if (f.size > 15 * 1024 * 1024) {
        setError('图片过大（超过 15MB），请压缩后再试')
        return
      }
      setFile(f)
      setError('')
      setSaved(false)
      setPredictions([])
      const url = URL.createObjectURL(f)
      setPreview(url)
      try {
        setThumb(await makeThumbnail(url))
      } catch {
        setThumb(url)
      }
      setStage('loading-model')
      // 立即用本次上传的 URL 触发识别，避免等待 state 更新导致读到旧预览
      void runRecognitionFor(url)
    },
    [runRecognitionFor]
  )

  // 对当前图片重新识别
  const runRecognition = useCallback(() => {
    if (!preview) return
    void runRecognitionFor(preview)
  }, [preview, runRecognitionFor])

  const birdMap = useMemo(() => new Map(BIRDS.map((b) => [b.id, b])), [])
  const candidates = useMemo(
    () =>
      predictions
        .filter((p) => p.birdId && birdMap.has(p.birdId))
        .slice(0, 6)
        .map((p) => ({ ...p, bird: birdMap.get(p.birdId!)! })),
    [predictions, birdMap]
  )

  const selectedBird = selectedBirdId ? birdMap.get(selectedBirdId) : undefined

  const confirm = () => {
    if (!selectedBird || !file) return
    const birdPred = predictions.find((p) => p.birdId === selectedBird.id)
    addRecord({
      birdId: selectedBird.id,
      birdName: selectedBird.name,
      scientific: selectedBird.scientific,
      confidence: Math.round(birdPred?.similarity ?? 0),
      candidates: candidates.map((c) => ({
        id: c.bird.id,
        name: c.bird.name,
        scientific: c.bird.scientific,
        score: Math.round(c.similarity),
      })),
      photo: thumb,
      locationName: locationName.trim() || '未填写地点',
      spotId: spotId || undefined,
      date,
      count,
      note: note.trim(),
    })
    setSaved(true)
    toast(
      '已保存观鸟记录',
      `${selectedBird.name} · ${date} · 相似度 ${Math.round(birdPred?.similarity ?? 0)}%`
    )
  }

  const reset = () => {
    setFile(null)
    setPreview('')
    setThumb('')
    setPredictions([])
    setSelectedBirdId('')
    setSaved(false)
    setError('')
    setStage('idle')
    setNote('')
    setCount(1)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="animate-fade-in">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-forest-600">
          AI Identify
        </p>
        <h1 className="section-title mt-1">上传照片，AI 帮你认鸟</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-500">
          识别完全在你的浏览器本地完成 —— TensorFlow.js 运行 MobileNetV2 模型，
          照片不会上传到任何服务器。确认鸟种后即可一键保存为观鸟记录。
        </p>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.15fr]">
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
              const f = e.dataTransfer.files?.[0]
              if (f) void handleFile(f)
            }}
            className={`relative overflow-hidden rounded-2xl border-2 border-dashed transition ${
              dragging
                ? 'border-forest-500 bg-forest-50'
                : file
                  ? 'border-stone-200 bg-stone-100'
                  : 'border-stone-300 bg-white hover:border-forest-400'
            }`}
          >
            {preview ? (
              <div className="relative">
                <img
                  src={preview}
                  alt="上传的照片"
                  className="aspect-[4/3] w-full object-cover"
                />
                <button
                  onClick={reset}
                  className="absolute right-3 top-3 rounded-lg bg-white/90 p-1.5 text-stone-700 shadow-sm transition hover:bg-white"
                  aria-label="移除"
                >
                  <X className="h-4 w-4" />
                </button>
                {(stage === 'loading-model' || stage === 'analyzing') && (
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
                  <Upload className="h-6 w-6" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-stone-800">
                    点击选择照片，或拖拽到此处
                  </span>
                  <span className="mt-1 block text-xs text-stone-400">
                    支持 JPG / PNG / WebP，最大 15MB
                  </span>
                </span>
              </button>
            )}
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void handleFile(f)
              }}
            />
          </div>

          {file && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={() => inputRef.current?.click()} className="btn-secondary">
                <RefreshCw className="h-4 w-4" />
                换一张
              </button>
              {stage === 'done' && (
                <button onClick={() => void runRecognition()} className="btn-secondary">
                  <Sparkles className="h-4 w-4" />
                  重新识别
                </button>
              )}
            </div>
          )}

          {error && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="mt-4 rounded-xl border border-forest-200 bg-forest-50/60 p-3.5">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" />
              <p className="text-xs leading-relaxed text-forest-800">
                <strong className="font-semibold">隐私说明：</strong>
                模型文件与图像处理全部发生在你的浏览器内，照片不会离开设备，也不会保存到服务器。
                只有你主动点击「确认并记录」时，缩略图才会连同记录一起存入本机浏览器。
              </p>
            </div>
          </div>

          {stage === 'idle' && (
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
          {stage === 'idle' && (
            <div className="flex h-full min-h-[20rem] flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-stone-100 text-3xl">
                🪶
              </span>
              <p className="mt-4 text-sm font-medium text-stone-600">等待上传照片</p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-stone-400">
                上传一张鸟类照片后，这里会显示识别结果与相似度。
              </p>
            </div>
          )}

          {(stage === 'loading-model' || stage === 'analyzing') && (
            <div className="flex h-full min-h-[20rem] flex-col items-center justify-center rounded-2xl border border-stone-200 bg-white p-8 text-center">
              <Loader2 className="h-10 w-10 animate-spin text-forest-600" />
              <p className="mt-4 text-sm font-medium text-stone-700">{loadMsg}</p>
              <p className="mt-1.5 text-xs text-stone-400">
                首次使用需下载约 14MB 模型，之后会命中浏览器缓存
              </p>
              <div className="mt-5 h-1.5 w-48 overflow-hidden rounded-full bg-stone-100">
                <div className="h-full w-1/3 animate-pulse rounded-full bg-forest-400" />
              </div>
            </div>
          )}

          {stage === 'done' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-stone-200 bg-white p-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-base font-bold text-stone-900">
                    识别结果
                  </h3>
                  <span className="text-xs text-stone-400">耗时 {elapsed} ms</span>
                </div>

                {candidates.length === 0 ? (
                  <div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm leading-relaxed text-amber-800">
                    模型没有在图鉴中找到明确对应的鸟种。常见原因：照片中的鸟不在
                    ImageNet 类别覆盖范围内、背景干扰过大，或不是鸟类照片。
                    你可以先保存到「观鸟记录」再手动在图鉴中选择鸟种。
                  </div>
                ) : (
                  <ul className="mt-4 space-y-2.5">
                    {candidates.map((c, i) => {
                      const active = selectedBirdId === c.bird.id
                      return (
                        <li key={c.bird.id}>
                          <button
                            onClick={() => {
                              setSelectedBirdId(c.bird.id)
                              setSaved(false)
                            }}
                            className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                              active
                                ? 'border-forest-500 bg-forest-50 ring-1 ring-forest-300'
                                : 'border-stone-200 hover:border-forest-300 hover:bg-stone-50'
                            }`}
                          >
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
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}

                {predictions.some((p) => !p.birdId && p.probability > 0.02) && (
                  <details className="mt-4 rounded-xl bg-stone-50 p-3">
                    <summary className="cursor-pointer text-xs font-medium text-stone-500">
                      查看模型原始输出（ImageNet 类别）
                    </summary>
                    <ul className="mt-2 space-y-1 text-xs text-stone-500">
                      {predictions
                        .filter((p) => !p.birdId)
                        .slice(0, 5)
                        .map((p) => (
                          <li key={p.index} className="flex justify-between gap-2">
                            <span className="truncate">{p.rawLabel}</span>
                            <span className="tabular-nums text-stone-400">
                              {(p.probability * 100).toFixed(2)}%
                            </span>
                          </li>
                        ))}
                    </ul>
                  </details>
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
                      onClick={confirm}
                      disabled={saved}
                      className="btn-primary flex-1"
                    >
                      <Save className="h-4 w-4" />
                      {saved ? '已保存 ✓' : '确认并记录'}
                    </button>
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

                  {saved && (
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
            </div>
          )}

          {stage === 'error' && (
            <div className="flex h-full min-h-[20rem] flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/50 p-8 text-center">
              <span className="text-3xl">⚠️</span>
              <p className="mt-3 text-sm font-medium text-rose-800">识别过程出错</p>
              <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-rose-700">{error}</p>
              <button onClick={() => void runRecognition()} className="btn-primary mt-5">
                <RefreshCw className="h-4 w-4" />
                重试
              </button>
            </div>
          )}
        </div>
      </div>

      <ModelStatus />
    </div>
  )
}

function ModelStatus() {
  const state = getLoadState()
  return (
    <div className="mt-8 rounded-xl border border-stone-200 bg-white px-4 py-3 text-xs text-stone-400">
      识别引擎：TensorFlow.js {state.state === 'ready' ? '· 模型已缓存' : '· 模型按需加载'} ·
      MobileNetV2 / ImageNet-1000 · 图录参考 bird-image-specs.json 生成的插画与视觉特征融合
    </div>
  )
}
