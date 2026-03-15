"use client"
import { useState, useEffect } from "react"
import { useTheme } from "@/components/shared/ThemeContext"
import { SCHEDULE_BLOCKS } from "@/lib/mockSchedule"

const DAYS_HEADER = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"]
const FULL_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

const GOAL_BLOCK_STYLE = {
  g1: { background: "#bdf0cc", text: "#1a2e1f" },
  g2: { background: "#dcc6fa", text: "#2b1f3a" },
  g3: { background: "#bedcff", text: "#1a2e3a" },
}
const FALLBACK_STYLE = { background: "#e0daf9", text: "#1a1a2e" }

function buildMonthGrid() {
  const today = new Date()
  const year = today.getFullYear()
  const month = today.getMonth()

  // First day of the month
  const firstDay = new Date(year, month, 1)
  const offset = firstDay.getDay() // 0 = Sunday

  const grid = [] // Array of rows (weeks)
  let currentWeek = []
  
  // Padding cells before the first of the month
  for (let i = 0; i < offset; i++) {
    const d = new Date(year, month, 1 - (offset - i))
    currentWeek.push(d)
  }

  // Days of current month + padding to finish the final week
  const lastDay = new Date(year, month + 1, 0)
  const totalDays = lastDay.getDate()
  
  for (let i = 1; i <= totalDays; i++) {
    currentWeek.push(new Date(year, month, i))
    if (currentWeek.length === 7) {
      grid.push(currentWeek)
      currentWeek = []
    }
  }

  // Padding end of month
  if (currentWeek.length > 0) {
    let nextMonthDay = 1
    while(currentWeek.length < 7) {
      currentWeek.push(new Date(year, month + 1, nextMonthDay++))
    }
    grid.push(currentWeek)
  }

  return grid
}

export default function MonthView() {
  const { theme } = useTheme()
  const [allBlocks, setAllBlocks] = useState(SCHEDULE_BLOCKS)
  
  useEffect(() => {
    const saved = localStorage.getItem('chronos_schedule')
    if (saved) {
      try {
        setAllBlocks(JSON.parse(saved))
      } catch (e) {
        console.error("Failed to load saved schedule in MonthView:", e)
      }
    }
  }, [])

  const isDark = theme === "dark"
  const grid = buildMonthGrid()
  const todayStr = new Date().toDateString()

  // Theme Colors
  const textMuted   = isDark ? "#9ca3af" : "#6b7280"
  const headerText  = isDark ? "#d1d5db" : "#374151" 
  const headerBg    = isDark ? "rgba(255, 255, 255, 0.05)" : "rgba(0, 0, 0, 0.04)"
  const textDim     = isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.3)"
  const textMain    = isDark ? "#ffffff" : "#1f2937"
  const gridLine    = isDark ? "rgba(255,255,255,0.05)" : "#e5e7eb"
  const todayHighlight = isDark ? "#f39c12" : "#f39c12" 

  return (
    <div style={{ fontFamily: "var(--font-sans)", display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      {/* Day Headers (SUN, MON...) */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", borderBottom: `1px solid ${gridLine}`, flexShrink: 0, background: headerBg }}>
        {DAYS_HEADER.map((d) => (
          <div key={d} style={{ padding: "12px 0", textAlign: "center", fontSize: "11px", fontWeight: 700, letterSpacing: "0.08em", color: headerText }}>
            {d}
          </div>
        ))}
      </div>

      {/* Grid */}
      <div style={{ flex: 1, overflowY: "auto", scrollbarWidth: "none", display: "flex", flexDirection: "column" }}>
        {grid.map((week, wi) => (
          <div key={wi} style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", borderBottom: `1px solid ${gridLine}`, flex: 1, minHeight: "110px" }}>
            {week.map((dateObj, di) => {
              const isToday = dateObj.toDateString() === todayStr
              const isCurrentMonth = dateObj.getMonth() === new Date().getMonth()
              const dayName = FULL_DAYS[dateObj.getDay()]
              
              // Find blocks for this exact day
              const blocks = allBlocks.filter(b => b.day === dayName)
              
              // If it's not the current simulated week, hide blocks for cleaner demo look (or leave them)
              // We'll show them to populate the calendar fully.
              const visible = blocks.slice(0, 3)
              const overflow = blocks.length - 3

              return (
                <div key={di} style={{ padding: "8px", borderRight: di < 6 ? `1px solid ${gridLine}` : "none", display: "flex", flexDirection: "column", gap: "6px" }}>
                  {/* Date number */}
                  <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: "2px" }}>
                    <div style={{ 
                      width: "28px", height: "28px", minWidth: "28px", minHeight: "28px", flexShrink: 0,
                      borderRadius: "50%", background: isToday ? todayHighlight : "transparent", 
                      display: "flex", alignItems: "center", justifyContent: "center", 
                      fontSize: "13px", fontWeight: isToday ? 700 : 500, 
                      color: isToday ? "#ffffff" : (isCurrentMonth ? textMain : textDim) 
                    }}>
                      {dateObj.getDate()}
                    </div>
                  </div>

                  {/* Pills */}
                  {isCurrentMonth && visible.map((block) => {
                    const bStyle = GOAL_BLOCK_STYLE[block.goal_id] ?? FALLBACK_STYLE
                    return (
                      <div key={block.id} style={{ height: "22px", borderRadius: "6px", background: bStyle.background, padding: "0 8px", display: "flex", alignItems: "center", justifyContent: "space-between", overflow: "hidden" }}>
                        <span style={{ fontSize: "10px", fontWeight: 600, color: bStyle.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {block.title}
                        </span>
                        {block.is_anchor && (
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={bStyle.text} strokeWidth="2" style={{ flexShrink: 0, opacity: 0.6 }}>
                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                            <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                          </svg>
                        )}
                      </div>
                    )
                  })}

                  {/* Overflow */}
                  {isCurrentMonth && overflow > 0 && (
                    <div style={{ fontSize: "10px", fontWeight: 500, color: textMuted, paddingLeft: "8px", marginTop: "-2px" }}>
                      +{overflow} more
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
