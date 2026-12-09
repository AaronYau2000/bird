import { useEffect, useState } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import HomePage from './pages/HomePage'
import EncyclopediaPage from './pages/EncyclopediaPage'
import BirdDetailPage from './pages/BirdDetailPage'
import MapPage from './pages/MapPage'
import IdentifyPage from './pages/IdentifyPage'
import RecordsPage from './pages/RecordsPage'
import { useRecords } from './hooks/useRecords'
import { RecordToastProvider } from './components/RecordToast'

function NavItem({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `relative rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
          isActive
            ? 'bg-forest-50 text-forest-800'
            : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
        }`
      }
    >
      {({ isActive }) => (
        <>
          {children}
          {isActive && (
            <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-forest-600" />
          )}
        </>
      )}
    </NavLink>
  )
}

function Header() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const { records } = useRecords()
  const location = useLocation()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  const links = [
    { to: '/', label: '首页' },
    { to: '/encyclopedia', label: '观鸟百科' },
    { to: '/map', label: '观鸟地图' },
    { to: '/identify', label: 'AI 识鸟' },
    { to: '/records', label: '我的记录' },
  ]

  return (
    <header
      className={`sticky top-0 z-[1000] transition-all duration-300 ${
        scrolled
          ? 'border-b border-stone-200 bg-white/90 shadow-sm backdrop-blur-md'
          : 'border-b border-transparent bg-white/70 backdrop-blur-sm'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <NavLink to="/" className="group flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-600 text-lg shadow-sm transition-transform group-hover:scale-105">
            🐦
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-serif text-lg font-bold text-stone-900">观鸟志</span>
            <span className="text-[10px] uppercase tracking-[0.2em] text-stone-400">
              Birding SZ · HK
            </span>
          </span>
        </NavLink>

        <nav className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <NavItem key={l.to} to={l.to}>
              {l.label}
            </NavItem>
          ))}
          <NavLink
            to="/records"
            className="ml-2 inline-flex items-center gap-1.5 rounded-lg bg-forest-50 px-3 py-2 text-sm font-medium text-forest-700 transition-colors hover:bg-forest-100"
          >
            <span>📔</span>
            <span className="tabular-nums">{records.length}</span>
          </NavLink>
        </nav>

        <button
          onClick={() => setOpen((v) => !v)}
          className="btn-ghost px-2 md:hidden"
          aria-label="菜单"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            {open ? (
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            ) : (
              <path d="M3 6h18M3 12h18M3 18h18" strokeLinecap="round" />
            )}
          </svg>
        </button>
      </div>

      {open && (
        <div className="border-t border-stone-200 bg-white px-4 py-2 md:hidden">
          <nav className="flex flex-col">
            {links.map((l) => (
              <NavItem key={l.to} to={l.to}>
                {l.label}
              </NavItem>
            ))}
          </nav>
        </div>
      )}
    </header>
  )
}

function Footer() {
  return (
    <footer className="mt-20 border-t border-stone-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl">🐦</span>
              <span className="font-serif text-lg font-bold text-stone-900">观鸟志</span>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-stone-500">
              面向深圳与中国香港的观鸟指南：鸟种图鉴、观鸟点地图、浏览器端 AI 鸟种识别，以及你自己的观鸟日志。
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-stone-900">功能导航</h3>
            <ul className="mt-3 space-y-2 text-sm text-stone-500">
              <li>
                <NavLink to="/encyclopedia" className="hover:text-forest-700">
                  观鸟百科全书
                </NavLink>
              </li>
              <li>
                <NavLink to="/map" className="hover:text-forest-700">
                  观鸟地图（深圳 / 香港）
                </NavLink>
              </li>
              <li>
                <NavLink to="/identify" className="hover:text-forest-700">
                  上传照片 AI 识鸟
                </NavLink>
              </li>
              <li>
                <NavLink to="/records" className="hover:text-forest-700">
                  我的观鸟记录
                </NavLink>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-stone-900">观鸟提示</h3>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-stone-500">
              <li>· 拍摄保护鸟类请使用长焦镜头并保持距离</li>
              <li>· 禁止使用闪光灯与播放鸣叫录音</li>
              <li>· 请勿投喂、惊扰或追赶野生动物</li>
              <li>· 进入自然保护区前请查阅最新管理公告</li>
            </ul>
          </div>
        </div>
        <div className="mt-8 border-t border-stone-100 pt-6 text-xs text-stone-400">
          <p>
            鸟种信息参考《中国香港鸟类名录》《深圳野生动物志》等公开资料整理，仅供观鸟参考，具体记录请以官方发布为准。
          </p>
          <p className="mt-2">
            AI 识别支持两种模式：云端视觉大模型（照片直连你所配置的服务商，API Key 仅存于本机浏览器）与浏览器端 TensorFlow.js + MobileNetV2 本地推理（照片不出设备）。
          </p>
        </div>
      </div>
    </footer>
  )
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname])
  return null
}

export default function App() {
  return (
    <RecordToastProvider>
      <ScrollToTop />
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/encyclopedia" element={<EncyclopediaPage />} />
            <Route path="/encyclopedia/:id" element={<BirdDetailPage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/identify" element={<IdentifyPage />} />
            <Route path="/records" element={<RecordsPage />} />
            <Route path="*" element={<HomePage />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </RecordToastProvider>
  )
}
