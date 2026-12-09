import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Trash2,
  Download,
  BookOpen,
  MapPin,
  CalendarDays,
  TrendingUp,
  X,
  Pencil,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useRecords, type BirdRecord } from '../hooks/useRecords'
import { useRecordToast } from '../components/RecordToast'

const MONTH_LABELS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']

export default function RecordsPage() {
  const { records, removeRecord, clearAll, stats, updateRecord } = useRecords()
  const { toast } = useRecordToast()
  const [filter, setFilter] = useState<string>('全部')
  const [editing, setEditing] = useState<BirdRecord | null>(null)

  const filtered = useMemo(
    () => (filter === '全部' ? records : records.filter((r) => r.birdId === filter)),
    [records, filter]
  )

  const monthData = useMemo(
    () =>
      stats.byMonth.map((count, i) => ({
        month: MONTH_LABELS[i],
        记录数: count,
      })),
    [stats.byMonth]
  )

  const speciesData = useMemo(
    () =>
      stats.bySpecies.slice(0, 8).map((s) => ({
        name: s.name,
        次数: s.count,
      })),
    [stats.bySpecies]
  )

  const locationData = useMemo(
    () =>
      stats.byLocation.slice(0, 6).map(([name, count]) => ({
        name: name.length > 14 ? `${name.slice(0, 14)}…` : name,
        次数: count,
      })),
    [stats.byLocation]
  )

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(records, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `观鸟记录_${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast('记录已导出', `共 ${records.length} 条记录`)
  }

  const exportCsv = () => {
    const header = '日期,鸟种,学名,相似度%,数量,地点,备注'
    const rows = records.map((r) =>
      [
        r.date,
        r.birdName,
        r.scientific,
        Math.round(r.confidence),
        r.count,
        `"${r.locationName.replace(/"/g, '""')}"`,
        `"${r.note.replace(/"/g, '""')}"`,
      ].join(',')
    )
    const blob = new Blob([`﻿${header}\n${rows.join('\n')}`], {
      type: 'text/csv;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `观鸟记录_${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast('CSV 已导出', `共 ${records.length} 条记录`)
  }

  if (records.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <header>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-forest-600">
            My Records
          </p>
          <h1 className="section-title mt-1">我的观鸟记录</h1>
        </header>
        <div className="mt-10 rounded-2xl border border-dashed border-stone-300 bg-white py-20 text-center">
          <span className="text-5xl">📔</span>
          <h2 className="mt-4 font-serif text-xl font-bold text-stone-900">
            还没有任何观鸟记录
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-stone-500">
            前往「AI 识鸟」上传一张照片，识别出鸟种并确认后，就能在这里生成你的第一条观鸟记录。
            记录保存在本机浏览器，可随时导出。
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link to="/identify" className="btn-primary">
              去识别一张照片
            </Link>
            <Link to="/map" className="btn-secondary">
              找找观鸟点
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-forest-600">
            My Records
          </p>
          <h1 className="section-title mt-1">我的观鸟记录</h1>
          <p className="mt-1.5 text-sm text-stone-500">
            数据保存在你的浏览器本地（localStorage），不会上传服务器。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={exportJson} className="btn-secondary">
            <Download className="h-4 w-4" />
            导出 JSON
          </button>
          <button onClick={exportCsv} className="btn-secondary">
            <Download className="h-4 w-4" />
            导出 CSV
          </button>
          <button
            onClick={() => {
              if (confirm('确定要清空全部观鸟记录吗？此操作不可撤销。')) {
                clearAll()
                toast('记录已清空', '所有本地观鸟记录已删除', 'info')
              }
            }}
            className="btn-secondary text-rose-600 hover:border-rose-300 hover:bg-rose-50"
          >
            <Trash2 className="h-4 w-4" />
            清空
          </button>
        </div>
      </header>

      {/* 统计卡 */}
      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<BookOpen className="h-4 w-4" />}
          label="记录总数"
          value={stats.total}
          unit="条"
        />
        <StatCard
          icon={<TrendingUp className="h-4 w-4" />}
          label="累计鸟种"
          value={stats.species}
          unit="种"
        />
        <StatCard
          icon={<CalendarDays className="h-4 w-4" />}
          label="观察个体"
          value={stats.totalCount}
          unit="只"
        />
        <StatCard
          icon={<MapPin className="h-4 w-4" />}
          label="到访地点"
          value={stats.byLocation.length}
          unit="处"
        />
      </div>

      {/* 图表 */}
      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 lg:col-span-2">
          <h2 className="font-serif text-base font-bold text-stone-900">每月记录分布</h2>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: '#a8a29e' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#a8a29e' }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #e7e5e4',
                    fontSize: 12,
                  }}
                  cursor={{ fill: '#f5f5f4' }}
                />
                <Bar dataKey="记录数" fill="#4f8c64" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <h2 className="font-serif text-base font-bold text-stone-900">高频鸟种</h2>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={speciesData}
                  dataKey="次数"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {speciesData.map((_, i) => (
                    <Cell
                      key={i}
                      fill={['#4f8c64', '#0ea5e9', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6', '#f97316', '#64748b'][i % 8]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #e7e5e4',
                    fontSize: 12,
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={60}
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 11 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {locationData.length > 0 && (
        <div className="mt-5 rounded-2xl border border-stone-200 bg-white p-5">
          <h2 className="font-serif text-base font-bold text-stone-900">到访地点分布</h2>
          <div className="mt-4 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={locationData}
                layout="vertical"
                margin={{ left: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#a8a29e' }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#57534e' }}
                  axisLine={false}
                  tickLine={false}
                  width={110}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #e7e5e4',
                    fontSize: 12,
                  }}
                  cursor={{ fill: '#f5f5f4' }}
                />
                <Bar dataKey="次数" fill="#0ea5e9" radius={[0, 6, 6, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* 记录列表 */}
      <div className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-bold text-stone-900">
            记录明细
            <span className="ml-2 text-sm font-normal text-stone-400">
              {filtered.length} 条
            </span>
          </h2>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="input w-auto"
          >
            <option value="全部">全部鸟种</option>
            {stats.bySpecies.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}（{s.count}）
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((r) => {
            return (
              <article
                key={r.id}
                className="card card-hover flex overflow-hidden"
              >
                {r.photo ? (
                  <img
                    src={r.photo}
                    alt={r.birdName}
                    className="w-28 shrink-0 object-cover"
                  />
                ) : (
                  <div className="flex w-28 shrink-0 items-center justify-center bg-stone-100 text-2xl">
                    🐦
                  </div>
                )}
                <div className="flex min-w-0 flex-1 flex-col p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/encyclopedia/${r.birdId}`}
                        className="truncate text-sm font-semibold text-stone-800 hover:text-forest-700"
                      >
                        {r.birdName}
                      </Link>
                      <p className="truncate text-[11px] italic text-stone-400">
                        {r.scientific}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        if (confirm(`删除「${r.birdName}」这条记录？`)) {
                          removeRecord(r.id)
                          toast('记录已删除', r.birdName, 'info')
                        }
                      }}
                      className="shrink-0 rounded-md p-1 text-stone-300 transition hover:bg-rose-50 hover:text-rose-500"
                      aria-label="删除"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-500">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-3 w-3" />
                      {r.date}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {r.locationName}
                    </span>
                    <span>× {r.count}</span>
                  </div>

                  <div className="mt-2 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100">
                      <span
                        className="block h-full rounded-full bg-gradient-to-r from-forest-400 to-forest-600"
                        style={{ width: `${Math.min(100, r.confidence)}%` }}
                      />
                    </span>
                    <span className="text-[11px] font-semibold tabular-nums text-forest-700">
                      {Math.round(r.confidence)}%
                    </span>
                  </div>

                  {r.note && (
                    <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-stone-500">
                      {r.note}
                    </p>
                  )}

                  <button
                    onClick={() => setEditing(r)}
                    className="mt-auto pt-2 text-left text-[11px] text-stone-400 transition hover:text-forest-700"
                  >
                    <Pencil className="mr-1 inline h-3 w-3" />
                    编辑详情
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      </div>

      {editing && (
        <EditModal
          record={editing}
          onClose={() => setEditing(null)}
          onSave={(patch) => {
            updateRecord(editing.id, patch)
            setEditing(null)
            toast('记录已更新')
          }}
        />
      )}
    </div>
  )
}

function StatCard({
  icon,
  label,
  value,
  unit,
}: {
  icon: React.ReactNode
  label: string
  value: number
  unit: string
}) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-stone-400">
        <span className="text-forest-600">{icon}</span>
        <span className="text-xs font-medium">{label}</span>
      </div>
      <p className="mt-2 font-serif text-3xl font-bold text-stone-900">
        {value}
        <span className="ml-1 text-sm font-normal text-stone-400">{unit}</span>
      </p>
    </div>
  )
}

function EditModal({
  record,
  onClose,
  onSave,
}: {
  record: BirdRecord
  onClose: () => void
  onSave: (patch: Partial<BirdRecord>) => void
}) {
  const [locationName, setLocationName] = useState(record.locationName)
  const [date, setDate] = useState(record.date)
  const [count, setCount] = useState(record.count)
  const [note, setNote] = useState(record.note)

  return (
    <div
      className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-lg font-bold text-stone-900">
            编辑「{record.birdName}」
          </h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label className="label">地点名称</label>
            <input
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              className="input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">日期</label>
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
          </div>
          <div>
            <label className="label">备注</label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              className="input resize-none"
            />
          </div>
        </div>

        <div className="mt-5 flex gap-2">
          <button
            onClick={() => onSave({ locationName, date, count, note })}
            className="btn-primary flex-1"
          >
            保存修改
          </button>
          <button onClick={onClose} className="btn-secondary">
            取消
          </button>
        </div>
      </div>
    </div>
  )
}
