import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Calendar,
  Feather,
  MapPin,
  Ruler,
  Volume2,
  Star,
  Utensils,
  Lightbulb,
  Home,
} from 'lucide-react'
import { BIRDS } from '../data/birds'
import { SPOTS } from '../data/spots'
import {
  SEASON_LABEL,
  SEASON_COLOR,
  STATUS_COLOR,
  STATUS_LABEL,
  monthsLabel,
} from '../data/types'

export default function BirdDetailPage() {
  const { id } = useParams()
  const bird = BIRDS.find((b) => b.id === id)

  if (!bird) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <p className="text-5xl">🪶</p>
        <h1 className="mt-4 font-serif text-2xl font-bold text-stone-900">未找到该鸟种</h1>
        <p className="mt-2 text-sm text-stone-500">该条目可能已被移除或链接有误。</p>
        <Link to="/encyclopedia" className="btn-primary mt-6">
          返回观鸟百科
        </Link>
      </div>
    )
  }

  const spots = SPOTS.filter((s) => s.birds.includes(bird.id))
  const related = BIRDS.filter(
    (b) => b.id !== bird.id && b.family === bird.family
  ).slice(0, 4)

  return (
    <article className="animate-fade-in">
      <div className="border-b border-stone-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8">
          <Link
            to="/encyclopedia"
            className="inline-flex items-center gap-1.5 text-sm text-stone-500 transition hover:text-forest-700"
          >
            <ArrowLeft className="h-4 w-4" />
            返回观鸟百科
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* 头部 */}
        <div className="grid gap-8 py-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12 lg:py-12">
          <div className="overflow-hidden rounded-3xl bg-stone-100 shadow-xl shadow-stone-900/5">
            <img
              src={bird.image}
              alt={bird.name}
              className="aspect-[4/3] w-full object-cover"
            />
          </div>

          <div className="flex flex-col">
            <div className="flex flex-wrap gap-2">
              <span className={`chip ${STATUS_COLOR[bird.status]}`}>
                {STATUS_LABEL[bird.status]}
              </span>
              <span className={`chip ${SEASON_COLOR[bird.distribution.sz]}`}>
                深圳·{SEASON_LABEL[bird.distribution.sz]}
              </span>
              <span className={`chip ${SEASON_COLOR[bird.distribution.hk]}`}>
                香港·{SEASON_LABEL[bird.distribution.hk]}
              </span>
            </div>

            <h1 className="mt-4 font-serif text-4xl font-bold text-stone-900">{bird.name}</h1>
            <p className="mt-1.5 text-lg italic text-stone-500">{bird.scientific}</p>
            <p className="text-sm text-stone-400">{bird.english}</p>

            <p className="mt-5 text-sm leading-relaxed text-stone-600">{bird.summary}</p>

            <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Fact icon={<Ruler className="h-3.5 w-3.5" />} label="体长" value={`${bird.length} cm`} />
              {bird.wingspan && (
                <Fact icon={<Feather className="h-3.5 w-3.5" />} label="翼展" value={`${bird.wingspan} cm`} />
              )}
              {bird.weight && (
                <Fact icon={<Star className="h-3.5 w-3.5" />} label="体重" value={`${bird.weight} g`} />
              )}
              <Fact
                icon={<Calendar className="h-3.5 w-3.5" />}
                label="可见月份"
                value={monthsLabel(bird.months)}
              />
            </dl>

            <div className="mt-6 flex flex-wrap gap-2">
              {bird.tags.map((t) => (
                <span key={t} className="chip border-stone-200 bg-stone-50 text-stone-600">
                  #{t}
                </span>
              ))}
            </div>

            <Link to="/identify" className="btn-primary mt-7 self-start">
              上传照片识别这只鸟
            </Link>
          </div>
        </div>

        {/* 详情 */}
        <div className="grid gap-6 pb-16 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Section title="简介" icon={<Feather className="h-4 w-4" />}>
              <p className="text-sm leading-7 text-stone-600">{bird.description}</p>
            </Section>

            <Section title="识别特征" icon={<Star className="h-4 w-4" />}>
              <ul className="space-y-2.5">
                {bird.fieldMarks.map((m) => (
                  <li key={m} className="flex gap-2.5 text-sm leading-relaxed text-stone-600">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-forest-500" />
                    {m}
                  </li>
                ))}
              </ul>
            </Section>

            <div className="grid gap-6 sm:grid-cols-2">
              <Section title="栖息环境" icon={<Home className="h-4 w-4" />}>
                <p className="text-sm leading-relaxed text-stone-600">{bird.habitat}</p>
              </Section>
              <Section title="食性" icon={<Utensils className="h-4 w-4" />}>
                <p className="text-sm leading-relaxed text-stone-600">{bird.diet}</p>
              </Section>
              <Section title="鸣声" icon={<Volume2 className="h-4 w-4" />}>
                <p className="text-sm leading-relaxed text-stone-600">{bird.voice}</p>
              </Section>
              <Section title="观察建议" icon={<Lightbulb className="h-4 w-4" />}>
                <p className="text-sm leading-relaxed text-stone-600">{bird.tips}</p>
              </Section>
            </div>
          </div>

          <aside className="space-y-6">
            <Section title="在哪里能看到" icon={<MapPin className="h-4 w-4" />}>
              {spots.length === 0 ? (
                <p className="text-sm text-stone-500">暂无推荐观鸟点。</p>
              ) : (
                <ul className="space-y-3">
                  {spots.map((s) => (
                    <li key={s.id}>
                      <Link
                        to="/map"
                        className="group flex items-start gap-2.5 rounded-xl border border-stone-200 p-3 transition hover:border-forest-300 hover:bg-forest-50/50"
                      >
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium leading-snug text-stone-800 group-hover:text-forest-700">
                            {s.name}
                          </span>
                          <span className="mt-0.5 block text-xs text-stone-400">
                            {s.region} · {s.district} · {s.bestTime}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section title="出现月份" icon={<Calendar className="h-4 w-4" />}>
              <div className="grid grid-cols-6 gap-1.5">
                {Array.from({ length: 12 }).map((_, i) => {
                  const m = i + 1
                  const active = bird.months.includes(m)
                  const now = new Date().getMonth() + 1
                  return (
                    <div
                      key={m}
                      title={`${m}月`}
                      className={`flex h-9 items-center justify-center rounded-lg text-xs font-medium ${
                        active
                          ? now === m
                            ? 'bg-forest-600 text-white'
                            : 'bg-forest-100 text-forest-700'
                          : 'bg-stone-100 text-stone-300'
                      }`}
                    >
                      {m}
                    </div>
                  )
                })}
              </div>
              <p className="mt-3 text-xs text-stone-400">
                绿色表示可能出现，深绿色为当前月份。
              </p>
            </Section>
          </aside>
        </div>

        {related.length > 0 && (
          <section className="border-t border-stone-200 py-10">
            <h2 className="section-title">同科其他鸟种</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((b) => (
                <Link
                  key={b.id}
                  to={`/encyclopedia/${b.id}`}
                  className="card card-hover group flex items-center gap-3 p-3"
                >
                  <img
                    src={b.image}
                    alt={b.name}
                    loading="lazy"
                    className="h-14 w-14 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-stone-800">{b.name}</p>
                    <p className="truncate text-xs italic text-stone-400">{b.scientific}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  )
}

function Fact({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-3">
      <dt className="flex items-center gap-1.5 text-[11px] text-stone-400">
        {icon}
        {label}
      </dt>
      <dd className="mt-1 text-sm font-semibold text-stone-800">{value}</dd>
    </div>
  )
}

function Section({
  title,
  icon,
  children,
}: {
  title: string
  icon?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5">
      <h2 className="mb-3 flex items-center gap-2 font-serif text-base font-bold text-stone-900">
        {icon && <span className="text-forest-600">{icon}</span>}
        {title}
      </h2>
      {children}
    </section>
  )
}
