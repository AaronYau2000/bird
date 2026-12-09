import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  MapPin,
  Star,
  Clock,
  Bus,
  X,
  ChevronRight,
  Filter,
  Navigation,
} from 'lucide-react'
import { SPOTS, type BirdingSpot } from '../data/spots'
import { BIRDS } from '../data/birds'
import { SEASON_COLOR, SEASON_LABEL, monthsLabel } from '../data/types'

const REGION_CENTER: Record<string, [number, number]> = {
  深圳: [22.5431, 114.0579],
  香港: [22.3193, 114.1694],
}

export default function MapPage() {
  const mapRef = useRef<L.Map | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const markersRef = useRef<Map<string, L.Marker>>(new Map())
  const [region, setRegion] = useState<'全部' | '深圳' | '香港'>('全部')
  const [selected, setSelected] = useState<BirdingSpot | null>(null)
  const [month, setMonth] = useState<number>(new Date().getMonth() + 1)
  const [showList, setShowList] = useState(true)

  const visible = useMemo(
    () =>
      SPOTS.filter((s) => {
        if (region !== '全部' && s.region !== region) return false
        if (s.bestMonths.includes(month)) return true
        // 全年可去的点即使不是最佳月份也保留
        return s.bestMonths.length >= 10
      }),
    [region, month]
  )

  // 初始化地图
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current, {
      center: REGION_CENTER['深圳'],
      zoom: 11,
      zoomControl: true,
      attributionControl: true,
    })
    mapRef.current = map

    // OpenStreetMap 标准瓦片：无需 API Key，可直接静态部署使用
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 贡献者',
      maxZoom: 19,
    }).addTo(map)

    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  // 同步标记
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    markersRef.current.forEach((m) => m.remove())
    markersRef.current.clear()

    visible.forEach((spot) => {
      const isSel = selected?.id === spot.id
      const marker = L.marker([spot.lat, spot.lng], {
        icon: L.divIcon({
          className: '',
          html: `<div class="bird-marker${isSel ? ' is-selected' : ''}" style="width:30px;height:30px">${spot.rating}</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        }),
        title: spot.name,
      })
      marker.on('click', () => {
        setSelected(spot)
        map.flyTo([spot.lat, spot.lng], Math.max(map.getZoom(), 13), { duration: 0.8 })
      })
      marker.addTo(map)
      markersRef.current.set(spot.id, marker)
    })
  }, [visible, selected])

  // 选中项飞行定位
  useEffect(() => {
    const map = mapRef.current
    if (!map || !selected) return
    map.flyTo([selected.lat, selected.lng], Math.max(map.getZoom(), 13), { duration: 0.8 })
  }, [selected])

  const switchRegion = (r: '全部' | '深圳' | '香港') => {
    setRegion(r)
    const map = mapRef.current
    if (!map) return
    if (r === '全部') {
      map.flyToBounds(
        L.latLngBounds([
          [22.15, 113.85],
          [22.75, 114.6],
        ]),
        { duration: 0.8 }
      )
    } else {
      map.flyTo(REGION_CENTER[r], 11.5, { duration: 0.8 })
    }
  }

  const locate = () => {
    const map = mapRef.current
    if (!map) return
    map.locate({ setView: true, maxZoom: 13, enableHighAccuracy: true })
    map.once('locationfound', (e) => {
      const latitude = e.latlng.lat
      const longitude = e.latlng.lng
      L.circleMarker([latitude, longitude], {
        radius: 9,
        color: '#2563eb',
        fillColor: '#3b82f6',
        fillOpacity: 0.6,
        weight: 2,
      })
        .addTo(map)
        .bindPopup('你在这里')
    })
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col">
      {/* 顶部工具栏 */}
      <div className="z-[500] shrink-0 border-b border-stone-200 bg-white px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-stone-200 p-0.5">
            {(['全部', '深圳', '香港'] as const).map((r) => (
              <button
                key={r}
                onClick={() => switchRegion(r)}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                  region === r
                    ? 'bg-forest-600 text-white shadow-sm'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-1.5">
            <Filter className="h-3.5 w-3.5 text-stone-400" />
            <span className="text-xs text-stone-500">月份</span>
            <input
              type="range"
              min={1}
              max={12}
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="w-24 accent-forest-600"
            />
            <span className="w-8 text-sm font-semibold tabular-nums text-stone-700">
              {month}月
            </span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button onClick={locate} className="btn-secondary" title="定位到我的位置">
              <Navigation className="h-4 w-4" />
              <span className="hidden sm:inline">定位</span>
            </button>
            <button
              onClick={() => setShowList((v) => !v)}
              className="btn-secondary lg:hidden"
            >
              {showList ? '隐藏列表' : '显示列表'}
            </button>
          </div>
        </div>
        <p className="mt-2 text-xs text-stone-400">
          共 {visible.length} 个推荐观鸟点 · 标记上的数字为推荐指数（1-5）· 拖动地图可浏览其他区域
        </p>
      </div>

      <div className="relative flex min-h-0 flex-1">
        {/* 地图 */}
        <div ref={containerRef} className="h-full w-full flex-1" />

        {/* 侧栏列表 */}
        <aside
          className={`z-[500] flex w-full shrink-0 flex-col border-l border-stone-200 bg-white transition-all duration-300 lg:w-96 ${
            showList
              ? 'absolute inset-x-0 bottom-0 h-[46%] lg:static lg:h-full'
              : 'absolute inset-x-0 bottom-0 h-0 overflow-hidden lg:h-full lg:w-0 lg:border-l-0'
          }`}
        >
          <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
            <h2 className="font-serif text-base font-bold text-stone-900">推荐观鸟点</h2>
            <button
              onClick={() => setShowList(false)}
              className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 lg:hidden"
              aria-label="收起"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="scrollbar-thin flex-1 overflow-y-auto p-3">
            <ul className="space-y-2.5">
              {visible.map((spot) => (
                <li key={spot.id}>
                  <button
                    onClick={() => setSelected(spot)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      selected?.id === spot.id
                        ? 'border-forest-400 bg-forest-50'
                        : 'border-stone-200 hover:border-forest-300 hover:bg-stone-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-semibold leading-snug text-stone-800">
                        {spot.name}
                      </span>
                      <span className="flex shrink-0 items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`h-3 w-3 ${
                              i < spot.rating ? 'fill-amber-400 text-amber-400' : 'text-stone-300'
                            }`}
                          />
                        ))}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-500">
                      {spot.summary}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-400">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {spot.region} · {spot.district}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {spot.bestTime.split(' / ')[0]}
                      </span>
                      <span className="font-medium text-forest-600">
                        {spot.birds.length} 种鸟
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
            {visible.length === 0 && (
              <p className="py-12 text-center text-sm text-stone-400">
                该月份暂无推荐观鸟点，试试其他月份。
              </p>
            )}
          </div>
        </aside>

        {/* 详情弹窗 */}
        {selected && (
          <SpotDetail spot={selected} onClose={() => setSelected(null)} />
        )}
      </div>
    </div>
  )
}

function SpotDetail({
  spot,
  onClose,
}: {
  spot: BirdingSpot
  onClose: () => void
}) {
  const birds = spot.birds
    .map((id) => BIRDS.find((b) => b.id === id))
    .filter((b): b is (typeof BIRDS)[number] => Boolean(b))

  const grouped = useMemo(() => {
    const byFamily = new Map<string, typeof birds>()
    for (const b of birds) {
      const fam = b.family.split(' ')[0]
      if (!byFamily.has(fam)) byFamily.set(fam, [])
      byFamily.get(fam)!.push(b)
    }
    return [...byFamily.entries()].sort((a, b) => b[1].length - a[1].length)
  }, [birds])

  const nowMonth = new Date().getMonth() + 1
  const inSeason = spot.bestMonths.includes(nowMonth)

  return (
    <div className="absolute inset-x-0 bottom-0 z-[600] max-h-[80%] overflow-y-auto rounded-t-2xl border-t border-stone-200 bg-white shadow-2xl sm:inset-x-auto sm:right-4 sm:bottom-4 sm:max-h-[calc(100%-2rem)] sm:w-[26rem] sm:rounded-2xl sm:border">
      <div className="sticky top-0 z-10">
        <div className="relative h-36 overflow-hidden rounded-t-2xl bg-stone-100 sm:rounded-t-2xl">
          <img src={spot.cover} alt={spot.name} className="h-full w-full object-cover" />
          <button
            onClick={onClose}
            className="absolute right-3 top-3 rounded-lg bg-white/90 p-1.5 text-stone-700 shadow-sm transition hover:bg-white"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-4 pb-3 pt-10">
            <p className="text-xs font-medium text-white/85">
              {spot.region} · {spot.district} · {spot.habitatType}
            </p>
            <h2 className="mt-0.5 font-serif text-lg font-bold text-white">{spot.name}</h2>
          </div>
        </div>
      </div>

      <div className="space-y-5 p-4">
        <div className="flex flex-wrap gap-2">
          {inSeason && (
            <span className="chip border-forest-200 bg-forest-50 text-forest-700">
              ✓ 当前为推荐季节
            </span>
          )}
          <span className="chip border-stone-200 bg-stone-50 text-stone-600">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            推荐指数 {spot.rating}/5
          </span>
          <span className="chip border-stone-200 bg-stone-50 text-stone-600">
            <Clock className="h-3 w-3" />
            {spot.bestTime}
          </span>
        </div>

        <p className="text-sm leading-relaxed text-stone-600">{spot.description}</p>

        <div className="rounded-xl bg-stone-50 p-3.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            交通方式
          </h3>
          <p className="mt-1.5 flex gap-2 text-sm leading-relaxed text-stone-600">
            <Bus className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" />
            {spot.transport}
          </p>
        </div>

        {spot.facilities.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              设施
            </h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {spot.facilities.map((f) => (
                <span key={f} className="chip border-stone-200 bg-white text-stone-600">
                  {f}
                </span>
              ))}
            </div>
          </div>
        )}

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            可能出现的鸟种（{birds.length} 种）
          </h3>
          <div className="mt-3 space-y-3">
            {grouped.map(([family, list]) => (
              <div key={family}>
                <p className="mb-1.5 text-xs font-medium text-stone-400">{family}</p>
                <div className="flex flex-wrap gap-1.5">
                  {list.map((b) => (
                    <Link
                      key={b.id}
                      to={`/encyclopedia/${b.id}`}
                      title={`${b.scientific} · ${monthsLabel(b.months)}`}
                      className="group inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white py-1 pl-1 pr-2 text-xs text-stone-700 transition hover:border-forest-400 hover:bg-forest-50"
                    >
                      <img
                        src={b.image}
                        alt={b.name}
                        loading="lazy"
                        className="h-6 w-6 rounded-md object-cover"
                      />
                      {b.name}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {spot.notes.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-700">
              注意事项
            </h3>
            <ul className="mt-2 space-y-1.5">
              {spot.notes.map((n) => (
                <li key={n} className="flex gap-2 text-xs leading-relaxed text-amber-900">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-500" />
                  {n}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pb-2">
          <Link to={`/identify`} className="btn-primary flex-1">
            在此记录观鸟
          </Link>
          <a
            href={`https://www.openstreetmap.org/?mlat=${spot.lat}&mlon=${spot.lng}#map=15/${spot.lat}/${spot.lng}`}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary"
          >
            在 OSM 打开
          </a>
        </div>

        {spot.caption && (
          <p className="pb-1 text-[10px] text-stone-300">{spot.caption}</p>
        )}
      </div>
    </div>
  )
}

export { SEASON_COLOR, SEASON_LABEL }
