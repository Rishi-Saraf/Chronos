"use client"
import { useTheme } from "@/components/shared/ThemeContext"
import { SCHEDULE_BLOCKS, GOAL_MAP } from "@/lib/mockSchedule"
import CognitiveLoadPill from "@/components/shared/CognitiveLoadPill"
import { useState, useRef, useEffect } from "react"

const DAYS = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"]
const HOURS_START  = 0
const HOURS_END    = 24
const TOTAL_HOURS  = HOURS_END - HOURS_START
const HOUR_HEIGHT  = 100 // Exact from mockup rhythm
const GRID_HEIGHT  = TOTAL_HOURS * HOUR_HEIGHT

const DEMO_DAY = "Monday"

export default function DayView({ day = DEMO_DAY }) {
  const scrollRef = useRef(null)

  const [allBlocks, setAllBlocks] = useState(SCHEDULE_BLOCKS)
  
  useEffect(() => {
    const saved = localStorage.getItem('chronos_schedule')
    if (saved) {
      try {
        setAllBlocks(JSON.parse(saved))
      } catch (e) {
        console.error("Failed to load saved schedule in DayView:", e)
      }
    }
  }, [])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 6 * HOUR_HEIGHT
    }
  }, [])

  const { theme } = useTheme()
  const isDark = theme === "dark"

  const blocks = allBlocks.filter((b) => b.day === day)
  
  // Theme colors
  const textPrimary = isDark ? "#f9fafb" : "#111827"
  const textMuted   = isDark ? "#9ca3af" : "#6b7280"
  const textDim     = isDark ? "rgba(255,255,255,0.3)" : "rgba(0,0,0,0.3)"
  const gridLine    = isDark ? "rgba(255,255,255,0.05)" : "#f3f4f6"

  const now = new Date()
  const nowMinutes = (now.getHours() - HOURS_START) * 60 + now.getMinutes()
  const nowPct = nowMinutes / (TOTAL_HOURS * 60)
  const showCurrentLine = nowPct >= 0 && nowPct <= 1

  function timeToPercent(timeStr) {
    const [h, m] = timeStr.split(":").map(Number)
    return ((h - HOURS_START) * 60 + m) / (TOTAL_HOURS * 60)
  }

  function formatHourLabel(hour) {
    if (hour === 24) return "12 am"
    if (hour === 12) return "12 pm"
    if (hour === 0)  return "12 am"
    if (hour < 12)  return `${hour} am`
    return `${hour - 12} pm`
  }

  const GOAL_BLOCK_STYLE = {
    g1: { background: "#bdf0cc", text: "#1a2e1f" },
    g2: { background: "#dcc6fa", text: "#2b1f3a" },
    g3: { background: "#bedcff", text: "#1a2e3a" },
  }
  const FALLBACK_STYLE = { background: "#e0daf9", text: "#1a1a2e" }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden", fontFamily: "var(--font-sans)" }}>
      {/* Scrollable grid matching WeekView exactly */}
      <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", scrollbarWidth: "none", position: "relative", paddingTop: "12px" }}>
        <div style={{ display: "flex", height: `${GRID_HEIGHT}px`, position: "relative", marginBottom: "24px" }}>
          
          {/* Time labels axis (matches WeekView exactly) */}
          <div style={{ width: "56px", flexShrink: 0, position: "relative" }}>
            {Array.from({ length: TOTAL_HOURS + 1 }, (_, i) => {
              const hour = HOURS_START + i
              if (hour > HOURS_END) return null
              return (
                <div key={hour} style={{ position: "absolute", top: `${i * HOUR_HEIGHT - 8}px`, left: 0, right: "12px", fontSize: "11px", color: textMuted, fontWeight: 500, textAlign: "right", whiteSpace: "nowrap" }}>
                  {formatHourLabel(hour)}
                </div>
              )
            })}
          </div>

          {/* Day Column */}
          <div style={{ flex: 1, position: "relative" }}>
            {/* Hour lines */}
            {Array.from({ length: TOTAL_HOURS }, (_, i) => (
              <div key={i} style={{ position: "absolute", top: `${i * HOUR_HEIGHT}px`, left: 0, right: 0, height: "1px", background: gridLine }} />
            ))}

            {/* Current time indicator */}
            {showCurrentLine && (
              <div style={{ position: "absolute", top: `${nowPct * GRID_HEIGHT}px`, left: 0, right: 0, height: "1px", background: "#ef4444", zIndex: 10 }}>
                <div style={{ position: "absolute", left: "-4px", top: "-3px", width: "7px", height: "7px", borderRadius: "50%", background: "#ef4444" }} />
              </div>
            )}

            {/* Empty slot triggers */}
            {[8, 12, 16].map((hour) => {
              const pct = ((hour - HOURS_START) * 60) / (TOTAL_HOURS * 60)
              const hasBlock = blocks.some(b => Math.abs(Number(b.start.split(":")[0]) - hour) < 1)
              if (hasBlock) return null
              return (
                <div key={hour} style={{ position: "absolute", top: `${pct * GRID_HEIGHT + 4}px`, left: "4px", right: "24px", height: `${HOUR_HEIGHT - 8}px`, borderRadius: "16px", border: `1px dashed ${gridLine}`, display: "flex", alignItems: "center", justifyContent: "center", opacity: 0, transition: "opacity 0.2s", cursor: "pointer" }}
                  onMouseEnter={e => e.currentTarget.style.opacity = 0.5}
                  onMouseLeave={e => e.currentTarget.style.opacity = 0}
                >
                  <span style={{ color: textDim, fontSize: "20px" }}>+</span>
                </div>
              )
            })}

            {/* Schedule Blocks (Wide detailed format) */}
            {blocks.map((block) => {
              const topPx    = timeToPercent(block.start) * GRID_HEIGHT
              const heightPx = (timeToPercent(block.end) - timeToPercent(block.start)) * GRID_HEIGHT
              const bStyle   = GOAL_BLOCK_STYLE[block.goal_id] ?? FALLBACK_STYLE

              return (
                <div
                  key={block.id}
                  style={{
                    position:      "absolute",
                    top:           `${topPx + 2}px`,
                    left:          "4px",
                    right:         "24px", 
                    height:        `${heightPx - 4}px`,
                    borderRadius:  "16px",
                    background:    bStyle.background,
                    overflow:      "hidden",
                    cursor:        "default",
                    display:       "flex",
                    flexDirection: "column",
                    padding:       "16px",
                    border:        block.is_anchor ? `2px solid ${bStyle.text}` : "none",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "4px" }}>
                    <span style={{ fontSize: "14px", fontWeight: 700, color: bStyle.text, lineHeight: 1.2 }}>
                      {block.title}
                    </span>
                    {block.is_anchor && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={bStyle.text} strokeWidth="2" style={{ opacity: 0.7 }}>
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                        <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                      </svg>
                    )}
                  </div>
                  
                  <div style={{ fontSize: "12px", fontWeight: 600, color: bStyle.text, opacity: 0.85, marginBottom: "12px" }}>
                    {block.start} - {block.end}
                  </div>

                  {heightPx > 80 && (
                    <div style={{ 
                      fontSize: "13px", 
                      fontWeight: 500,
                      color: bStyle.text, 
                      opacity: 0.95, 
                      lineHeight: 1.5, 
                      flex: 1, /* fills remaining space to keep bottom pill consistent */
                      overflowY: "auto",
                      scrollbarWidth: "none",
                      marginBottom: "12px",
                      paddingRight: "4px"
                    }}>
                      {block.reasoning}
                    </div>
                  )}

                  {heightPx > 60 && (
                    <div style={{ marginTop: "auto", display: "flex", alignItems: "center", gap: "8px" }}>
                      <CognitiveLoadPill load={block.load} />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
