import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Search,
  SlidersHorizontal,
  X,
  ChevronRight,
  MapPin,
  Star,
} from 'lucide-react'
import { BIRDS } from '../data/birds'
import { SPOTS } from '../data/spots'
import {
  SEASON_LABEL,
  SEASON_COLOR,
  STATUS_COLOR,
  STATUS_LABEL,
  monthsLabel,
  type Bird,
} from '../data/types'

export function BirdCard({ bird, compact = false }: { bird: Bird; compact?: boolean }) {
  return (
    <Link
      to={`/encyclopedia/${bird.id}`}
      className="card card-hover group flex flex-col overflow-hidden"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-stone-100">
        <img
          src={bird.image}
          alt={bird.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          onError={(e) => {
            const img = e.currentTarget
            img.style.display = 'none'
            const parent = img.parentElement
            if (parent && !parent.querySelector('.fallback-emoji')) {
              const s = document.createElement('span')
              s.className = 'fallback-emoji flex h-full w-full items-center justify-center text-4xl'
              s.textContent = '🐦'
              parent.appendChild(s)
            }
          }}
        />
        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          <span className={`chip ${STATUS_COLOR[bird.status]}`}>{STATUS_LABEL[bird.status]}</span>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-serif text-base font-bold text-stone-900">{bird.name}</h3>
          <span className="shrink-0 text-xs italic text-stone-400">{bird.length} cm</span>
        </div>
        <p className="mt-0.5 truncate text-xs italic text-stone-500">{bird.scientific}</p>
        {!compact && (
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-stone-500">{bird.summary}</p>
        )}
        <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
          <span className={`chip ${SEASON_COLOR[bird.distribution.sz]}`}>
            深圳·{SEASON_LABEL[bird.distribution.sz]}
          </span>
          <span className={`chip ${SEASON_COLOR[bird.distribution.hk]}`}>
            香港·{SEASON_LABEL[bird.distribution.hk]}
          </span>
        </div>
      </div>
    </Link>
  )
}

const ALL_FAMILIES = [...new Set(BIRDS.map((b) => b.family.split(' ')[0]))].sort()
const ALL_TAGS = [...new Set(BIRDS.flatMap((b) => b.tags))].sort()

export default function EncyclopediaPage() {
  const [query, setQuery] = useState('')
  const [family, setFamily] = useState<string>('全部')
  const [tag, setTag] = useState<string>('全部')
  const [season, setSeason] = useState<string>('全部')
  const [showFilters, setShowFilters] = useState(false)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return BIRDS.filter((b) => {
      if (family !== '全部' && !b.family.startsWith(family)) return false
      if (tag !== '全部' && !b.tags.includes(tag)) return false
      if (season !== '全部') {
        if (season === '深圳留鸟' && b.distribution.sz !== 'resident') return false
        if (season === '香港留鸟' && b.distribution.hk !== 'resident') return false
        if (season === '冬候鸟' && !['winter', 'passage'].includes(b.distribution.sz)) return false
        if (season === '夏候鸟' && b.distribution.sz !== 'summer') return false
        if (season === '罕见' && b.distribution.sz !== 'rare') return false
      }
      if (!q) return true
      return (
        b.name.includes(q) ||
        b.scientific.toLowerCase().includes(q) ||
        b.english.toLowerCase().includes(q) ||
        b.family.includes(q) ||
        b.tags.some((t) => t.toLowerCase().includes(q))
      )
    })
  }, [query, family, tag, season])

  const activeFilters = [family, tag, season].filter((v) => v !== '全部').length

  const reset = () => {
    setQuery('')
    setFamily('全部')
    setTag('全部')
    setSeason('全部')
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="animate-fade-in">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-forest-600">
          Encyclopedia
        </p>
        <h1 className="section-title mt-1">观鸟百科全书</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-500">
          收录深圳与中国香港地区有记录的 {BIRDS.length} 个代表性鸟种，包含识别特征、习性、叫声与季节分布，
          点击卡片查看详细图鉴。
        </p>
      </header>

      <div className="sticky top-16 z-30 -mx-4 mt-6 border-y border-stone-200 bg-stone-50/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索中文名、学名、英文名或标签，如「白鹭」「egret」"
              className="input pl-10 pr-9"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                aria-label="清空"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`btn-secondary shrink-0 ${activeFilters ? 'border-forest-400 text-forest-700' : ''}`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            筛选
            {activeFilters > 0 && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-forest-600 text-[11px] text-white">
                {activeFilters}
              </span>
            )}
          </button>
        </div>

        {showFilters && (
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label">科类</label>
              <select value={family} onChange={(e) => setFamily(e.target.value)} className="input">
                <option>全部</option>
                {ALL_FAMILIES.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">出现情况</label>
              <select value={season} onChange={(e) => setSeason(e.target.value)} className="input">
                <option>全部</option>
                <option>深圳留鸟</option>
                <option>香港留鸟</option>
                <option>冬候鸟</option>
                <option>夏候鸟</option>
                <option>罕见</option>
              </select>
            </div>
            <div>
              <label className="label">标签</label>
              <select value={tag} onChange={(e) => setTag(e.target.value)} className="input">
                <option>全部</option>
                {ALL_TAGS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-stone-500">
        <span>
          共 <span className="font-semibold text-stone-800 tabular-nums">{filtered.length}</span> 个鸟种
        </span>
        {activeFilters > 0 && (
          <button onClick={reset} className="text-xs text-forest-700 hover:underline">
            清除筛选
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-16 rounded-2xl border border-dashed border-stone-300 py-16 text-center">
          <p className="text-4xl">🔍</p>
          <p className="mt-3 text-sm text-stone-500">没有找到匹配的鸟种</p>
          <button onClick={reset} className="btn-secondary mt-4">
            重置筛选条件
          </button>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((b) => (
            <BirdCard key={b.id} bird={b} />
          ))}
        </div>
      )}

      <SpotHighlights />
    </div>
  )
}

function SpotHighlights() {
  const spots = SPOTS.slice(0, 3)
  return (
    <section className="mt-16">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-forest-600">
            Where to go
          </p>
          <h2 className="section-title mt-1">这些鸟在哪里能看到？</h2>
        </div>
        <Link to="/map" className="btn-secondary shrink-0">
          打开观鸟地图
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {spots.map((s) => (
          <Link
            key={s.id}
            to="/map"
            className="card card-hover group flex flex-col overflow-hidden"
          >
            <div className="relative aspect-[16/9] overflow-hidden bg-stone-100">
              <img
                src={s.cover}
                alt={s.name}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <span className="absolute left-2.5 top-2.5 chip border-white/60 bg-white/90 text-stone-700">
                <MapPin className="h-3 w-3" />
                {s.region} · {s.district}
              </span>
            </div>
            <div className="flex flex-1 flex-col p-4">
              <h3 className="font-serif text-sm font-bold text-stone-900">{s.name}</h3>
              <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-stone-500">{s.summary}</p>
              <div className="mt-3 flex items-center gap-1 text-xs text-amber-500">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`h-3.5 w-3.5 ${i < s.rating ? 'fill-amber-400 text-amber-400' : 'text-stone-300'}`}
                  />
                ))}
                <span className="ml-1.5 text-stone-400">
                  {s.birds.length} 种鸟可能出现
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}

export { monthsLabel }
