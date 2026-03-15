"use client"
import React, { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import GoalProgress from "@/components/sidebar/GoalProgress"
import ChatPanel from "@/components/chat/ChatPanel"
import { useTheme } from "@/components/shared/ThemeContext"

const VIEWS = [
  { label: "Month", href: "/calendar/month" },
  { label: "Week",  href: "/calendar/week"  },
  { label: "Day",   href: "/calendar/day"   },
]

export default function CalendarLayoutClient({ children }) {
  const pathname = usePathname()
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === "dark"

  const mainBg = isDark ? "#111115" : "#fcfcfd"
  const toolbarBgBtn = isDark ? "#2a2b36" : "#f3f4f6"
  const textPrimary = isDark ? "#f9fafb" : "#111827"
  const iconColor = isDark ? "#e5e7eb" : "#4b5563"

  return (
    <div
      style={{
        display:    "flex",
        height:     "100vh",
        width:      "100vw",
        background: "#0d0d14",
        fontFamily: "var(--font-sans)",
        overflow:   "hidden",
        padding:    "12px",
        gap:        "14px",
        position:   "relative",
        zIndex:     0,
      }}
    >
      {/* ── BACKGROUND GRADIENT BLOBS ── */}
      <div style={{
        position: "absolute",
        top: 0, left: 0, right: 0, bottom: 0,
        zIndex: -1,
        overflow: "hidden",
        pointerEvents: "none",
        opacity: 0.85
      }}>
        {/* Top-left Purple Blob */}
        <div style={{
          position: "absolute",
          top: "-15%", left: "-10%",
          width: "60vw", height: "60vh",
          background: "radial-gradient(circle, rgba(124, 106, 255, 0.45) 0%, rgba(124, 106, 255, 0) 70%)",
          filter: "blur(90px)",
          borderRadius: "50%",
        }} />
        
        {/* Top-right Pink/Peach Blob */}
        <div style={{
          position: "absolute",
          top: "-10%", right: "-10%",
          width: "50vw", height: "50vh",
          background: "radial-gradient(circle, rgba(235, 135, 155, 0.4) 0%, rgba(235, 135, 155, 0) 70%)",
          filter: "blur(90px)",
          borderRadius: "50%",
        }} />

        {/* Bottom-left Blue Blob */}
        <div style={{
          position: "absolute",
          bottom: "-10%", left: "-5%",
          width: "55vw", height: "55vh",
          background: "radial-gradient(circle, rgba(59, 100, 240, 0.35) 0%, rgba(59, 100, 240, 0) 70%)",
          filter: "blur(100px)",
          borderRadius: "50%",
        }} />

        {/* Bottom-right Red Blob */}
        <div style={{
          position: "absolute",
          bottom: "-15%", right: "-10%",
          width: "55vw", height: "55vh",
          background: "radial-gradient(circle, rgba(255, 106, 106, 0.3) 0%, rgba(255, 106, 106, 0) 70%)",
          filter: "blur(100px)",
          borderRadius: "50%",
        }} />
      </div>

      {/* ── LEFT SIDEBAR (Always dark) ──────────────── */}
      <aside
        style={{
          width:          "280px",
          flexShrink:     0,
          display:        "flex",
          flexDirection:  "column",
          gap:            "12px",
          overflowY:      "auto",
          scrollbarWidth: "none",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 4px 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: "32px", height: "32px", borderRadius: "50%", border: "1px solid rgba(255,255,255,0.18)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <span style={{ fontSize: "18px", fontWeight: 600, letterSpacing: "-0.2px", color: "#fff" }}>Chronos</span>
          </div>
          <div style={{ position: "relative", width: "32px", height: "32px", background: "#1c1d24", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            <div style={{ position: "absolute", top: "-3px", right: "-3px", width: "15px", height: "15px", background: "#b298f8", borderRadius: "50%", fontSize: "9px", fontWeight: 700, color: "#000", display: "flex", alignItems: "center", justifyContent: "center", border: "2px solid #111116" }}>6</div>
          </div>
        </div>
        <GoalProgress />
      </aside>

      {/* ── CALENDAR CARD (Theme adaptive) ───────────── */}
      <main
        style={{
          flex:          1,
          display:       "flex",
          flexDirection: "column",
          overflow:      "hidden",
          minWidth:      0,
          background:    mainBg,
          borderRadius:  "32px",
          boxShadow:     "0 8px 60px rgba(0,0,0,0.5)",
          border:        isDark ? "1px solid rgba(255,255,255,0.07)" : "none",
          transition:    "background 0.2s, color 0.2s",
        }}
      >
        {/* Toolbar */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "22px 24px 10px", flexShrink: 0 }}>
          <h1 style={{ fontSize: "22px", fontWeight: 600, color: textPrimary, margin: 0, letterSpacing: "-0.4px" }}>
            <CurrentMonthYear />
          </h1>

          <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
            {/* View switcher */}
            <div style={{ display: "flex", background: toolbarBgBtn, padding: "4px", borderRadius: "12px" }}>
              {VIEWS.map(({ label, href }) => {
                const isActive = pathname.startsWith(href)
                return (
                  <Link
                    key={href}
                    href={href}
                    style={{
                      padding:       "6px 20px",
                      background:    isActive ? (isDark ? "#3f3f4e" : "#ffffff") : "transparent",
                      color:         isActive ? textPrimary : (isDark ? "#9ca3af" : "#6b7280"),
                      fontSize:      "12px",
                      fontWeight:    isActive ? 600 : 500,
                      fontFamily:    "var(--font-sans)",
                      borderRadius:  "8px",
                      boxShadow:     isActive ? "0 1px 4px rgba(0,0,0,0.10)" : "none",
                      textDecoration:"none",
                      display:       "inline-flex",
                      alignItems:    "center",
                      letterSpacing: "-0.1px",
                      transition:    "all 0.12s",
                    }}
                  >
                    {label}
                  </Link>
                )
              })}
            </div>

            {/* Nav & Theme Toggle */}
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <button
                onClick={toggleTheme}
                style={{
                  height: "32px", width: "32px", border: "none", borderRadius: "8px", background: toolbarBgBtn, color: iconColor, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", marginRight: "8px"
                }}
              >
                {isDark ? "☀️" : "🌙"}
              </button>
              <CalNavBtn icon="‹" isDark={isDark} />
              <CalNavBtn label="Today" isDark={isDark} />
              <CalNavBtn icon="›" isDark={isDark} />
            </div>
          </div>
        </div>

        {/* Calendar content */}
        <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
          {children}
        </div>
      </main>

      {/* ── CHAT SIDEBAR (Always dark) ──────────────── */}
      <aside
        style={{
          width:        "320px",
          flexShrink:   0,
          background:   "#111115",
          border:       "1px solid rgba(255,255,255,0.07)",
          borderRadius: "32px",
          overflow:     "hidden",
          boxShadow:    "0 4px 30px rgba(0,0,0,0.4)",
        }}
      >
        <ChatPanel />
      </aside>
    </div>
  )
}

function CalNavBtn({ icon, label, isDark }) {
  const isLabel = !!label
  const bg = isDark ? "#2a2b36" : "#f3f4f6"
  const color = isDark ? "#e5e7eb" : "#4b5563"
  return (
    <button
      style={{
        height:         "32px",
        padding:        isLabel ? "0 16px" : "0",
        width:          isLabel ? "auto" : "32px",
        border:         "none",
        borderRadius:   "8px",
        background:     bg,
        color:          color,
        fontSize:       isLabel ? "13px" : "17px",
        fontWeight:     500,
        cursor:         "pointer",
        display:        "flex",
        alignItems:     "center",
        justifyContent: "center",
        fontFamily:     "var(--font-sans)",
        letterSpacing:  isLabel ? "-0.1px" : "0",
      }}
    >
      {icon ?? label}
    </button>
  )
}

function CurrentMonthYear() {
  const [mounted, setMounted] = useState(false)
  
  useEffect(() => {
    setMounted(true)
  }, [])
  
  if (!mounted) return null
  return new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })
}
