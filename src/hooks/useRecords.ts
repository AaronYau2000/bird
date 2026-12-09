import { useCallback, useEffect, useMemo, useState } from 'react'

export interface BirdRecord {
  id: string
  birdId: string
  birdName: string
  scientific: string
  /** 相似度百分比 0-100 */
  confidence: number
  /** 识别候选的前几名 */
  candidates: { id: string; name: string; scientific: string; score: number }[]
  /** 用户上传的照片（dataURL） */
  photo: string
  /** 观鸟地点名称 */
  locationName: string
  /** 观鸟点 id（可空） */
  spotId?: string
  lat?: number
  lng?: number
  /** 观鸟日期 ISO */
  date: string
  /** 数量 */
  count: number
  /** 备注 */
  note: string
  createdAt: number
}

const STORAGE_KEY = 'birding-records-v1'

function load(): BirdRecord[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as BirdRecord[]) : []
  } catch {
    return []
  }
}

function save(records: BirdRecord[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records))
  } catch (e) {
    // 超出配额时裁剪最旧的记录
    try {
      const trimmed = records.slice(0, Math.max(1, Math.floor(records.length / 2)))
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed))
    } catch {
      /* ignore */
    }
    console.warn('保存观鸟记录失败', e)
  }
}

export function useRecords() {
  const [records, setRecords] = useState<BirdRecord[]>(() => load())

  useEffect(() => {
    save(records)
  }, [records])

  const addRecord = useCallback((record: Omit<BirdRecord, 'id' | 'createdAt'>) => {
    const full: BirdRecord = {
      ...record,
      id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      createdAt: Date.now(),
    }
    setRecords((prev) => [full, ...prev])
    return full
  }, [])

  const updateRecord = useCallback((id: string, patch: Partial<BirdRecord>) => {
    setRecords((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }, [])

  const removeRecord = useCallback((id: string) => {
    setRecords((prev) => prev.filter((r) => r.id !== id))
  }, [])

  const clearAll = useCallback(() => setRecords([]), [])

  const stats = useMemo(() => {
    const bySpecies = new Map<string, { id: string; name: string; count: number }>()
    const byMonth = Array(12).fill(0) as number[]
    const byLocation = new Map<string, number>()
    let totalCount = 0

    for (const r of records) {
      const cur = bySpecies.get(r.birdId) ?? { id: r.birdId, name: r.birdName, count: 0 }
      cur.count += 1
      bySpecies.set(r.birdId, cur)
      totalCount += r.count || 1
      const m = new Date(r.date).getMonth()
      if (m >= 0 && m < 12) byMonth[m] += 1
      if (r.locationName) byLocation.set(r.locationName, (byLocation.get(r.locationName) ?? 0) + 1)
    }

    return {
      total: records.length,
      species: bySpecies.size,
      totalCount,
      bySpecies: [...bySpecies.values()].sort((a, b) => b.count - a.count),
      byMonth,
      byLocation: [...byLocation.entries()].sort((a, b) => b[1] - a[1]),
    }
  }, [records])

  return { records, addRecord, updateRecord, removeRecord, clearAll, stats }
}
