"use client"

import { useState, useEffect } from "react"
import { GOALS } from "@/lib/mockSchedule"


/**
 * GoalProgress — sidebar matching reference HTML exactly.
 * Each section is its own dark rounded card (#1c1d25, rounded-[1.5rem])
 */

const GOAL_COLORS = {
  g1: { bar: "#82e0aa", text: "#82e0aa" },  // matches reference
  g2: { bar: "#c2abff", text: "#c2abff" },
  g3: { bar: "#85c1e9", text: "#85c1e9" },
}

// Mini calendar logic
function buildMiniCal() {
  const today      = new Date()
  const year       = today.getFullYear()
  const month      = today.getMonth()
  const firstDay   = new Date(year, month, 1).getDay()
  const startOff   = firstDay === 0 ? 6 : firstDay - 1
  const daysInMon  = new Date(year, month + 1, 0).getDate()
  const cells      = []
  for (let i = 0; i < startOff; i++) cells.push(null)
  for (let d = 1; d <= daysInMon; d++) cells.push(d)
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return { weeks, today: today.getDate(), month, year }
}

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"]
const DAY_HDRS = ["Mo","Tu","We","Th","Fr","Sa","Su"]

const CARD = {
  background:   "#1c1d25",
  borderRadius: "24px",
  padding:      "20px",
  boxShadow:    "0 4px 20px rgba(0,0,0,0.3)",
}

export default function GoalProgress() {
  const { weeks, today, month, year } = buildMiniCal()
  const [goals, setGoals] = useState(GOALS)

  useEffect(() => {
    const saved = localStorage.getItem('chronos_goals')
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        // Map to sidebar format
        const mapped = parsed.map(g => ({
          id: g.id,
          title: g.raw_text,
          progress: 0,
          subTasks: g.sub_tasks.slice(0, 3).map(t => t.title)
        }))
        if (mapped.length > 0) setGoals(mapped)
      } catch (e) {
        console.error("Failed to load saved goals:", e)
      }
    }
  }, [])

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px", fontFamily: "var(--font-sans)" }}>

      {/* ── Mini Calendar card ── */}
      <div style={{ ...CARD }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
          <span style={{ fontSize: "13px", fontWeight: 500, color: "#e5e7eb" }}>
            {MONTHS[month]} {year}
          </span>
          <div style={{ display: "flex", gap: "4px" }}>
            <MiniArrow>‹</MiniArrow>
            <MiniArrow>›</MiniArrow>
          </div>
        </div>

        {/* Day headers */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", marginBottom: "8px" }}>
          {DAY_HDRS.map((d) => (
            <div key={d} style={{ textAlign: "center", fontSize: "10px", fontWeight: 600, color: "#4b5563" }}>{d}</div>
          ))}
        </div>

        {/* Weeks */}
        {weeks.map((week, wi) => (
          <div key={wi} style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", marginBottom: "4px" }}>
            {week.map((day, di) => (
              <div
                key={di}
                style={{
                  display:        "flex",
                  alignItems:     "center",
                  justifyContent: "center",
                  width:          "24px",
                  height:         "24px",
                  minWidth:       "24px",
                  minHeight:      "24px",
                  flexShrink:     0,
                  borderRadius:   "50%",
                  fontSize:       "11px",
                  fontWeight:     day === today ? 700 : 400,
                  color:          day === today ? "#000"
                                : !day         ? "transparent"
                                : "#d1d5db",
                  background:     day === today ? "#c2abff" : "transparent",
                  cursor:         day ? "pointer" : "default",
                  opacity:        !day ? 0 : 1,
                  margin:         "auto"
                }}
              >
                {day ?? ""}
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* ── Goal Progress card ── */}
      <div style={{ ...CARD, background: "linear-gradient(180deg, #1c1d25 0%, #1e1a26 100%)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
          <span style={{ fontSize: "13px", fontWeight: 600, color: "#f9fafb" }}>Goal Progress</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </div>

        {goals.map((goal, i) => {
          const gc = GOAL_COLORS[goal.id] ?? GOAL_COLORS.g1
          return (
            <div key={goal.id} style={{ marginBottom: i < goals.length - 1 ? "20px" : 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                <span style={{ fontSize: "12px", fontWeight: 500, color: "#f3f4f6" }}>{goal.title}</span>
                <span style={{ fontSize: "12px", fontWeight: 500, color: "#f3f4f6" }}>{goal.progress}%</span>
              </div>
              <div style={{ height: "6px", background: "#3a3a45", borderRadius: "9999px", overflow: "hidden", marginBottom: "8px" }}>
                <div style={{ width: `${goal.progress}%`, height: "100%", background: gc.bar, borderRadius: "9999px" }} />
              </div>
              {goal.subTasks.map((t) => (
                <div key={t} style={{ fontSize: "11px", color: "#6b7280", lineHeight: 1.8 }}>– {t}</div>
              ))}
            </div>
          )
        })}
      </div>

      {/* ── This week card ── */}
      <div style={{ ...CARD, position: "relative" }}>
        <span style={{ fontSize: "13px", fontWeight: 600, color: "#f9fafb", display: "block", marginBottom: "12px" }}>
          This week
        </span>
        <div style={{ fontSize: "12px", color: "#9ca3af", lineHeight: 1.9 }}>
          <span>Goal coverage: </span><span style={{ color: "#fff", fontWeight: 500 }}>3/3</span>
        </div>
        <div style={{ fontSize: "12px", color: "#9ca3af" }}>
          <span>Conflicts resolved: </span><span style={{ color: "#fff", fontWeight: 500 }}>2</span>
        </div>
        {/* Green checkmark */}
        <div style={{ position: "absolute", top: "18px", right: "18px", width: "20px", height: "20px", background: "#82e0aa", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#1c1d25" strokeWidth="3">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </div>
      </div>
    </div>
  )
}

function MiniArrow({ children }) {
  return (
    <button style={{ width: "24px", height: "24px", background: "#2a2b36", border: "none", borderRadius: "6px", display: "flex", alignItems: "center", justifyContent: "center", color: "#9ca3af", cursor: "pointer", fontSize: "14px", fontFamily: "var(--font-sans)" }}>
      {children}
    </button>
  )
}
