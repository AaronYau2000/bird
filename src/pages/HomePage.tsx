import { Link } from 'react-router-dom'
import {
  BookOpen,
  Map,
  Sparkles,
  BookMarked,
  ChevronRight,
  ArrowRight,
  Calendar,
} from 'lucide-react'
import { BIRDS } from '../data/birds'
import { SPOTS } from '../data/spots'
import { useRecords } from '../hooks/useRecords'

const FEATURES = [
  {
    to: '/encyclopedia',
    icon: BookOpen,
    title: '观鸟百科全书',
    desc: `${BIRDS.length} 个深圳与香港代表性鸟种，附识别特征、习性、叫声与季节分布。`,
    cta: '浏览图鉴',
    color: 'from-emerald-500/10 to-emerald-500/0',
    iconBg: 'bg-emerald-100 text-emerald-700',
  },
  {
    to: '/map',
    icon: Map,
    title: '观鸟地图',
    desc: `${SPOTS.length} 个推荐观鸟点，覆盖深圳与香港，标注每处可能出现的鸟种与最佳季节。`,
    cta: '打开地图',
    color: 'from-sky-500/10 to-sky-500/0',
    iconBg: 'bg-sky-100 text-sky-700',
  },
  {
    to: '/identify',
    icon: Sparkles,
    title: 'AI 识鸟',
    desc: '上传照片，浏览器本地运行 MobileNetV2 模型识别鸟种并给出相似度，照片不上传服务器。',
    cta: '上传照片',
    color: 'from-violet-500/10 to-violet-500/0',
    iconBg: 'bg-violet-100 text-violet-700',
  },
  {
    to: '/records',
    icon: BookMarked,
    title: '观鸟记录',
    desc: '确认识别后一键保存观鸟日志，含时间、地点、数量、备注，并提供图表统计与导出。',
    cta: '查看记录',
    color: 'from-amber-500/10 to-amber-500/0',
    iconBg: 'bg-amber-100 text-amber-700',
  },
]

export default function HomePage() {
  const { records, stats } = useRecords()

  const featured = BIRDS.slice(0, 8)
  const nowMonth = new Date().getMonth() + 1

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-stone-200 bg-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 18% 22%, rgba(79,140,100,0.20), transparent 45%), radial-gradient(circle at 82% 12%, rgba(14,165,233,0.16), transparent 42%)',
          }}
        />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
            <div className="animate-fade-in">
              <span className="chip border-forest-200 bg-forest-50 text-forest-700">
                <Calendar className="h-3 w-3" />
                专注珠江口 · 覆盖 {BIRDS.length} 个鸟种
              </span>
              <h1 className="mt-5 font-serif text-4xl font-bold leading-[1.15] text-stone-900 md:text-5xl lg:text-[3.4rem]">
                从一只鸟开始，
                <br />
                <span className="text-forest-600">认识深圳与香港的野性</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-stone-600">
                观鸟志是一份为华南都市观鸟者制作的实用指南：百科全书帮你认识每一种鸟，
                地图告诉你该去哪里找，AI 识鸟替你确认眼前这只到底是谁，
                确认之后，它就成为你的第一条观鸟记录。
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/identify" className="btn-primary">
                  <Sparkles className="h-4 w-4" />
                  上传照片识别
                </Link>
                <Link to="/map" className="btn-secondary">
                  <Map className="h-4 w-4" />
                  查找观鸟点
                </Link>
                {records.length > 0 && (
                  <Link to="/records" className="btn-ghost">
                    我的 {records.length} 条记录
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>

              <dl className="mt-10 grid max-w-lg grid-cols-3 gap-6 border-t border-stone-200 pt-6">
                <div>
                  <dt className="text-xs text-stone-400">收录鸟种</dt>
                  <dd className="mt-1 font-serif text-2xl font-bold text-stone-900">
                    {BIRDS.length}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-400">推荐观鸟点</dt>
                  <dd className="mt-1 font-serif text-2xl font-bold text-stone-900">
                    {SPOTS.length}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-400">我的记录</dt>
                  <dd className="mt-1 font-serif text-2xl font-bold text-stone-900">
                    {stats.total}
                    <span className="ml-1 text-xs font-normal text-stone-400">
                      / {stats.species} 种
                    </span>
                  </dd>
                </div>
              </dl>
            </div>

            {/* 视觉 */}
            <div className="relative animate-fade-in">
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {featured.slice(0, 6).map((b, i) => (
                  <Link
                    key={b.id}
                    to={`/encyclopedia/${b.id}`}
                    className={`card card-hover overflow-hidden ${
                      i % 3 === 0 ? 'mt-6' : ''
                    }`}
                  >
                    <img
                      src={b.image}
                      alt={b.name}
                      className="aspect-square w-full object-cover"
                      loading="lazy"
                    />
                    <div className="px-3 py-2">
                      <p className="truncate text-xs font-semibold text-stone-800">
                        {b.name}
                      </p>
                      <p className="truncate text-[10px] italic text-stone-400">
                        {b.scientific}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
              <div className="pointer-events-none absolute -right-4 -top-4 hidden h-24 w-24 animate-float rounded-full bg-forest-100/70 blur-2xl lg:block" />
            </div>
          </div>
        </div>
      </section>

      {/* 功能 */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-forest-600">
            Features
          </p>
          <h2 className="section-title mt-1">四个功能，一条完整的观鸟动线</h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-500">
            从「认识」到「找到」再到「记录」，每一步都在同一个站点内完成。
          </p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <Link
              key={f.to}
              to={f.to}
              className="card card-hover group relative overflow-hidden p-5"
            >
              <div
                className={`pointer-events-none absolute inset-0 bg-gradient-to-b ${f.color} opacity-0 transition-opacity group-hover:opacity-100`}
              />
              <div className="relative">
                <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${f.iconBg}`}>
                  <f.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-serif text-base font-bold text-stone-900">
                  {f.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-stone-500">{f.desc}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-forest-700">
                  {f.cta}
                  <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 本月推荐 */}
      <section className="border-y border-stone-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-forest-600">
                Seasonal
              </p>
              <h2 className="section-title mt-1">{nowMonth} 月该去哪里</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-stone-500">
                按月份筛选推荐观鸟点，找到当季最容易遇见的鸟。
              </p>
            </div>
            <Link to="/map" className="btn-secondary shrink-0">
              查看全部观鸟点
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-7 grid gap-4 md:grid-cols-3">
            {SPOTS.filter((s) => s.bestMonths.includes(nowMonth))
              .slice(0, 3)
              .map((s) => (
                <Link
                  key={s.id}
                  to="/map"
                  className="card card-hover group overflow-hidden"
                >
                  <div className="relative aspect-[16/9] overflow-hidden bg-stone-100">
                    <img
                      src={s.cover}
                      alt={s.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute left-3 top-3 chip border-white/60 bg-white/90 text-stone-700">
                      {s.region} · {s.district}
                    </span>
                  </div>
                  <div className="p-4">
                    <h3 className="font-serif text-sm font-bold text-stone-900">
                      {s.name}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-stone-500">
                      {s.summary}
                    </p>
                    <p className="mt-3 text-xs font-medium text-forest-700">
                      {s.birds.length} 种鸟可能出现
                    </p>
                  </div>
                </Link>
              ))}
          </div>
        </div>
      </section>

      {/* 鸟种速览 */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-forest-600">
              Species
            </p>
            <h2 className="section-title mt-1">鸟种速览</h2>
          </div>
          <Link to="/encyclopedia" className="btn-secondary shrink-0">
            全部 {BIRDS.length} 种
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {featured.map((b) => (
            <Link
              key={b.id}
              to={`/encyclopedia/${b.id}`}
              className="card card-hover group overflow-hidden"
            >
              <img
                src={b.image}
                alt={b.name}
                loading="lazy"
                className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="p-3">
                <p className="truncate text-sm font-semibold text-stone-800">{b.name}</p>
                <p className="truncate text-[11px] italic text-stone-400">
                  {b.scientific}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-forest-800 px-6 py-12 text-center sm:px-12">
          <div
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 30%, rgba(255,255,255,0.28), transparent 45%)',
            }}
          />
          <div className="relative">
            <h2 className="font-serif text-2xl font-bold text-white md:text-3xl">
              今晚就去看一只鸟
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-forest-100/90">
              深圳湾红树林的清晨、米埔的观鸟屋、大埔郊外的林鸟声——
              从一张照片开始，慢慢建立属于自己的观鸟档案。
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                to="/identify"
                className="btn bg-white px-5 py-2.5 text-sm font-medium text-forest-800 shadow-sm transition hover:bg-forest-50"
              >
                <Sparkles className="h-4 w-4" />
                上传第一张照片
              </Link>
              <Link
                to="/encyclopedia"
                className="btn border border-white/30 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/10"
              >
                <BookOpen className="h-4 w-4" />
                打开百科全书
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
