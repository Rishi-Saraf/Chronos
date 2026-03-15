"use client"
import { useTheme } from "@/components/shared/ThemeContext"
import { SCHEDULE_BLOCKS } from "@/lib/mockSchedule"
import CognitiveLoadPill from "@/components/shared/CognitiveLoadPill"
import { useState, useRef, useEffect } from "react"

const DAYS = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"]
const HOURS_START  = 0
const HOURS_END    = 24
const TOTAL_HOURS  = HOURS_END - HOURS_START
const HOUR_HEIGHT  = 100
const GRID_HEIGHT  = TOTAL_HOURS * HOUR_HEIGHT

const GOAL_BLOCK_STYLE = {
  g1: { background: "#bdf0cc", text: "#1a2e1f" },
  g2: { background: "#dcc6fa", text: "#2b1f3a" },
  g3: { background: "#bedcff", text: "#1a2e3a" },
}
const FALLBACK_STYLE = { background: "#e0daf9", text: "#1a1a2e" }

function getTodayName() {
  const idx = new Date().getDay()
  const map  = [6, 0, 1, 2, 3, 4, 5]
  return DAYS[map[idx]] ?? "Friday"
}
const TODAY_NAME = getTodayName()

function getWeekDates() {
  const today   = new Date()
  const dayOfWk = today.getDay() === 0 ? 6 : today.getDay() - 1
  const dates   = {}
  DAYS.forEach((name, i) => {
    const d = new Date(today)
    d.setDate(today.getDate() - dayOfWk + i)
    dates[name] = d.getDate()
  })
  return dates
}
const WEEK_DATES = getWeekDates()

function timeToPercent(timeStr) {
  const [h, m] = timeStr.split(":").map(Number)
  return ((h - HOURS_START) * 60 + m) / (TOTAL_HOURS * 60)
}

function percentToTime(percent) {
  const totalMinutes = percent * TOTAL_HOURS * 60
  const hours = HOURS_START + Math.floor(totalMinutes / 60)
  const minutes = Math.round(totalMinutes % 60)
  
  // Snap to 15 minute intervals
  const snappedMinutes = Math.round(minutes / 15) * 15
  let finalHours = hours
  let finalMinutes = snappedMinutes
  
  if (finalMinutes === 60) {
    finalHours += 1
    finalMinutes = 0
  }
  
  // Bound checks
  if (finalHours < HOURS_START) {
    finalHours = HOURS_START
    finalMinutes = 0
  }
  if (finalHours >= HOURS_END) {
    finalHours = HOURS_END
    finalMinutes = 0
  }
  
  const formattedHours = String(finalHours).padStart(2, '0')
  const formattedMinutes = String(finalMinutes).padStart(2, '0')
  return `${formattedHours}:${formattedMinutes}`
}

function formatHourLabel(hour) {
  if (hour === 24) return "12 am"
  if (hour === 12) return "12 pm"
  if (hour === 0)  return "12 am"
  if (hour < 12)  return `${hour} am`
  return `${hour - 12} pm`
}

export default function WeekView() {
  const [blocks, setBlocks] = useState(SCHEDULE_BLOCKS)
  const [tooltip, setTooltip] = useState(null)
  const [draggingId, setDraggingId] = useState(null)
  const dragOffset = useRef({ y: 0 })
  const scrollRef = useRef(null)

  useEffect(() => {
    const saved = localStorage.getItem('chronos_schedule')
    if (saved) {
      try {
        setBlocks(JSON.parse(saved))
      } catch (e) {
        console.error("Failed to load saved schedule:", e)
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

  const blocksByDay = Object.fromEntries(DAYS.map((d) => [d, []]))
  blocks.forEach((b) => { if (blocksByDay[b.day]) blocksByDay[b.day].push(b) })

  // Theme Colors
  const textMuted = isDark ? "#9ca3af" : "#6b7280"
  const textMain  = isDark ? "#ffffff" : "#1f2937"
  const gridLine  = isDark ? "rgba(255,255,255,0.05)" : "#f3f4f6"
  const headerDefault = isDark ? "transparent" : "#f9fafb"
  const headerToday   = isDark ? "#2a2b36" : "#2a2b33"
  const todayRing     = isDark ? "#c2abff" : "transparent"

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden", fontFamily: "var(--font-sans)" }}>

      {/* ── Day header pills ── */}
      <div style={{ display: "flex", flexShrink: 0, padding: "8px 16px 8px", marginLeft: "56px", gap: "4px", borderBottom: `1px solid ${gridLine}` }}>
        {DAYS.map((day) => {
          const isToday = day === TODAY_NAME
          const dateNum = WEEK_DATES[day]
          return (
            <div
              key={day}
              style={{
                flex:          1,
                display:       "flex",
                flexDirection: "column",
                alignItems:    "center",
                justifyContent: "center",
                paddingTop:    "8px",
                paddingBottom: "8px",
                borderRadius:  "16px",
                background:    isToday ? headerToday : headerDefault,
                border:        isToday && isDark ? `1px solid ${todayRing}` : "1px solid transparent",
                position:      "relative",
                minHeight:     "64px",
                cursor:        "pointer",
              }}
            >
              <span style={{ fontSize: "11px", fontWeight: 500, color: isToday ? (isDark ? "#e5e7eb" : "rgba(255,255,255,0.55)") : textMuted, marginBottom: "3px", fontFamily: "var(--font-sans)" }}>
                {day}
              </span>
              <span style={{ fontSize: "20px", fontWeight: 700, color: isToday ? "#ffffff" : textMain, lineHeight: 1, fontFamily: "var(--font-sans)", letterSpacing: "-0.5px" }}>
                {dateNum}
              </span>
            </div>
          )
        })}
      </div>

      {/* ── Scrollable grid ── */}
      <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", scrollbarWidth: "none", position: "relative", paddingTop: "12px" }}>
        <div style={{ display: "flex", height: `${GRID_HEIGHT}px`, position: "relative", marginBottom: "24px" }}>

          {/* Time labels */}
          <div style={{ width: "56px", flexShrink: 0, position: "relative" }}>
            {Array.from({ length: TOTAL_HOURS + 1 }, (_, i) => {
              const hour = HOURS_START + i
              if (hour > HOURS_END) return null
              return (
                <div key={hour} style={{ position: "absolute", top: `${i * HOUR_HEIGHT - 8}px`, left: 0, right: "6px", fontSize: "11px", color: textMuted, fontWeight: 500, textAlign: "right", whiteSpace: "nowrap" }}>
                  {formatHourLabel(hour)}
                </div>
              )
            })}
          </div>

          {/* Day columns */}
          {DAYS.map((day) => {
            const isToday = day === TODAY_NAME
            const blocks  = blocksByDay[day] ?? []
            return (
              <div
                key={day}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  if (!draggingId) return
                  
                  const rect = e.currentTarget.getBoundingClientRect()
                  const y = e.clientY - rect.top
                  const adjustedY = y - dragOffset.current.y
                  
                  const percent = adjustedY / GRID_HEIGHT
                  const newStartTimeStr = percentToTime(percent)
                  
                  setBlocks(prev => prev.map(block => {
                    if (block.id === draggingId) {
                      // Calculate duration in minutes from original string
                      const [sh, sm] = block.start.split(":").map(Number)
                      const [eh, em] = block.end.split(":").map(Number)
                      const durationMins = (eh * 60 + em) - (sh * 60 + sm)
                      
                      // Calculate new end time
                      const [nsh, nsm] = newStartTimeStr.split(":").map(Number)
                      const newEndTotalMins = nsh * 60 + nsm + durationMins
                      
                      let neh = Math.floor(newEndTotalMins / 60)
                      let nem = newEndTotalMins % 60
                      
                      // Bound check end time
                      if (neh > HOURS_END || (neh === HOURS_END && nem > 0)) {
                         neh = HOURS_END
                         nem = 0
                      }
                      
                      const newEndTimeStr = `${String(neh).padStart(2, '0')}:${String(nem).padStart(2, '0')}`
                      
                      return { ...block, day: day, start: newStartTimeStr, end: newEndTimeStr }
                    }
                    return block
                  }))
                  setDraggingId(null)
                }}
                style={{
                  flex:       1,
                  position:   "relative",
                  background: isToday ? (isDark ? "rgba(255,255,255,0.02)" : "#fafafe") : "transparent",
                }}
              >
                {/* Hour lines */}
                {Array.from({ length: TOTAL_HOURS }, (_, i) => (
                  <div key={i} style={{ position: "absolute", top: `${i * HOUR_HEIGHT}px`, left: 0, right: 0, height: "1px", background: gridLine, pointerEvents: "none" }} />
                ))}

                {/* Schedule blocks */}
                {blocks.map((block) => {
                  const topPx    = timeToPercent(block.start) * GRID_HEIGHT
                  const heightPx = (timeToPercent(block.end) - timeToPercent(block.start)) * GRID_HEIGHT
                  const bStyle   = GOAL_BLOCK_STYLE[block.goal_id] ?? FALLBACK_STYLE

                  return (
                    <div
                      key={block.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggingId(block.id)
                        setTooltip(null)
                        const rect = e.currentTarget.getBoundingClientRect()
                        dragOffset.current.y = e.clientY - rect.top
                        
                        // Set drag image (optional, browsers handle this OK by default usually)
                        e.dataTransfer.effectAllowed = "move"
                      }}
                      onDragEnd={() => setDraggingId(null)}
                      onMouseEnter={(e) => {
                        if (draggingId) return; // Don't show tooltip while dragging
                        const rect = e.currentTarget.getBoundingClientRect()
                        setTooltip({ x: Math.min(rect.right + 8, window.innerWidth - 240), y: rect.top, text: block.reasoning })
                      }}
                      onMouseLeave={() => setTooltip(null)}
                      style={{
                        position:      "absolute",
                        top:           `${topPx + 2}px`,
                        left:          "4px",
                        right:         "4px",
                        height:        `${heightPx - 4}px`,
                        borderRadius:  "16px",
                        background:    bStyle.background,
                        overflow:      "hidden",
                        cursor:        draggingId === block.id ? "grabbing" : "grab",
                        opacity:       draggingId === block.id ? 0.5 : 1,
                        display:       "flex",
                        flexDirection: "column",
                        padding:       "10px 12px",
                        border:        block.is_anchor ? `2px solid ${bStyle.text}` : "none",
                        zIndex:        draggingId === block.id ? 10 : 1,
                        transition:    draggingId === block.id ? "none" : "top 0.2s ease, left 0.2s ease, background 0.2s ease",
                      }}
                    >
                      <span style={{ fontSize: "11px", fontWeight: 700, color: bStyle.text, lineHeight: 1.3, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: heightPx > 60 ? 2 : 1, WebkitBoxOrient: "vertical" }}>
                        {block.title}
                      </span>

                      {heightPx > 40 && (
                        <span style={{ fontSize: "10px", color: bStyle.text, opacity: 0.75, marginTop: "2px", fontWeight: 600 }}>
                          {block.start} - {block.end}
                        </span>
                      )}

                      {heightPx > 52 && (
                        <div style={{ position: "absolute", bottom: "8px", left: "10px", right: "24px", display: "flex", alignItems: "flex-end" }}>
                          <CognitiveLoadPill load={block.load} />
                        </div>
                      )}
                      {block.is_anchor && (
                        <svg style={{ position: "absolute", bottom: "8px", right: "8px", opacity: 0.7 }} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={bStyle.text} strokeWidth="2">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                          <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                        </svg>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>

      {tooltip && (
        <div style={{ position: "fixed", left: `${tooltip.x}px`, top: `${tooltip.y}px`, zIndex: 9999, background: "#1a1a24", border: "1px solid #2a2b36", borderRadius: "10px", padding: "8px 12px", maxWidth: "220px", fontSize: "11px", color: "#9ca3af", lineHeight: 1.5, pointerEvents: "none", boxShadow: "0 4px 24px rgba(0,0,0,0.5)" }}>
          {tooltip.text}
        </div>
      )}
    </div>
  )
}
