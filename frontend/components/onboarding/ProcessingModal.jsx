import { useEffect, useState } from "react"
import { api } from "@/utils/api"
import OnboardingContainer from "./OnboardingContainer"

export default function ProcessingModal({ 
  nextStep, 
  goals, 
  decomposedTasks, 
  profile, 
  constraints, 
  anchors, 
  setFinalSchedule 
}) {
  const [stage, setStage] = useState(0)

  useEffect(() => {
    const runSolver = async () => {
      try {
        setStage(1) // Reading existing schedule
        await new Promise(r => setTimeout(r, 800))
        
        setStage(2) // Analysing goals
        await new Promise(r => setTimeout(r, 1200))
        
        // 1. Group decomposed tasks by goal for the backend model
        const goalsWithSubTasks = goals.map(g => ({
          id: g.id,
          raw_text: g.title,
          domain: g.domain,
          priority: g.priority / 100,
          sub_tasks: decomposedTasks.filter(dt => dt.goal_id === g.id)
        }))

        // 2. Call the final solver pipeline
        const response = await api.post('/generate-schedule', {
          goals: goalsWithSubTasks,
          profile: profile,
          constraints: constraints,
          anchors: anchors
        })

        if (response.status === 'success') {
          console.log("Solver Success: Schedule generated", response.schedule.length, "blocks");
          setFinalSchedule(response.schedule)
          localStorage.setItem('chronos_schedule', JSON.stringify(response.schedule))
          localStorage.setItem('chronos_goals', JSON.stringify(goalsWithSubTasks))
          
          setStage(3) // Optimising schedule
          await new Promise(r => setTimeout(r, 1500))
          
          setStage(4) // Generating traces
          await new Promise(r => setTimeout(r, 800))
          
          console.log("Processing complete, moving to Ready screen");
          nextStep()
        }
      } catch (error) {
        console.error("Solver Error:", error)
        alert(error.message || "Failed to build your schedule. Please try again with fewer goals or less rigid constraints.")
      }
    }

    runSolver()
  }, []) // Run once on mount

  return (
    <OnboardingContainer showHeader={false} step={4} totalSteps={0}>
      <div style={{ padding: "40px 32px", display: "flex", flexDirection: "column", alignItems: "center" }}>
        
        {/* Header Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "40px", width: "100%", justifyContent: "center" }}>
          <div style={{ 
            width: "28px", height: "28px", 
            borderRadius: "50%", 
            border: "1.5px dashed rgba(124, 106, 255, 0.8)", 
            display: "flex", alignItems: "center", justifyContent: "center",
            color: "var(--accent)"
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <polyline points="12 6 12 12 16 14"/>
            </svg>
          </div>
          <span style={{ fontSize: "18px", fontWeight: 500, color: "white", letterSpacing: "0.2px" }}>Chronos</span>
        </div>

        {/* Animated Radar/Rings Icon */}
        <div style={{ position: "relative", width: "120px", height: "120px", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "32px" }}>
          {/* Ring 1 - Outer */}
          <div style={{ position: "absolute", width: "100%", height: "100%", border: "1px solid rgba(124, 106, 255, 0.2)", borderRadius: "50%", animation: "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite" }} />
          {/* Ring 2 - Middle */}
          <div style={{ position: "absolute", width: "70%", height: "70%", border: "1.5px solid rgba(124, 106, 255, 0.4)", borderRadius: "50%", animation: "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite 0.5s" }} />
          {/* Core Clock */}
          <div style={{ width: "48px", height: "48px", background: "rgba(124, 106, 255, 0.1)", border: "2px solid var(--accent)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", color: "white" }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <polyline points="12 6 12 12 16 14"/>
            </svg>
          </div>
        </div>

        {/* Titles */}
        <h2 style={{ fontSize: "24px", fontWeight: 600, color: "white", margin: "0 0 8px", letterSpacing: "-0.5px" }}>
          Building your schedule...
        </h2>
        <p style={{ color: "var(--text-dim)", fontSize: "14px", margin: "0 0 40px" }}>
          This usually takes 10-15 seconds
        </p>

        {/* Vertical Stepper List */}
        <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "24px", position: "relative", paddingLeft: "16px" }}>
          {/* Vertical Connecting Line */}
          <div style={{ position: "absolute", left: "25px", top: "16px", bottom: "16px", width: "1px", background: "rgba(255,255,255,0.1)", zIndex: 0 }} />

          {/* Step 1: Schedule */}
          <div style={{ display: "flex", gap: "16px", position: "relative", zIndex: 1 }}>
            <div style={{ width: "20px", height: "20px", borderRadius: "50%", background: stage >= 1 ? "#6AFFB8" : "#1a1a24", border: `2px solid ${stage >= 1 ? "#6AFFB8" : "rgba(255,255,255,0.2)"}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: "2px" }}>
              {stage >= 1 && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}
            </div>
            <div style={{ display: "flex", flexDirection: "column", opacity: stage >= 0 ? 1 : 0.4 }}>
              <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", color: stage >= 1 ? "var(--text-muted)" : "rgba(255,255,255,0.3)" }}>{stage >= 1 ? "DONE" : (stage === 0 ? "ACTIVE" : "PENDING")}</span>
              <span style={{ fontSize: "15px", fontWeight: 500, color: "white", margin: "4px 0" }}>Reading your existing schedule</span>
              {stage >= 1 && <span style={{ fontSize: "13px", color: "var(--text-dim)" }}>6 events extracted as anchors</span>}
            </div>
          </div>

          {/* Step 2: Goals */}
          <div style={{ display: "flex", gap: "16px", position: "relative", zIndex: 1 }}>
            <div style={{ width: "20px", height: "20px", borderRadius: "50%", background: stage >= 2 ? "#6AFFB8" : (stage === 1 ? "transparent" : "#1a1a24"), border: `2px solid ${stage >= 2 ? "#6AFFB8" : (stage === 1 ? "var(--accent)" : "rgba(255,255,255,0.2)")}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: "2px", position: "relative" }}>
              {stage >= 2 && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}
              {stage === 1 && <div style={{ width: "20px", height: "20px", border: "2px solid transparent", borderTopColor: "var(--accent)", borderRightColor: "var(--accent)", borderRadius: "50%", animation: "spin 1s linear infinite", position: "absolute", top: "-2px", left: "-2px" }} />}
            </div>
            <div style={{ display: "flex", flexDirection: "column", opacity: stage >= 1 ? 1 : 0.4 }}>
              <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", color: stage >= 2 ? "var(--text-muted)" : (stage === 1 ? "var(--accent)" : "rgba(255,255,255,0.3)") }}>
                {stage >= 2 ? "DONE" : (stage === 1 ? "ACTIVE — currently running" : "PENDING")}
              </span>
              <span style={{ fontSize: "15px", fontWeight: 500, color: stage === 1 ? "white" : (stage >= 2 ? "white" : "rgba(255,255,255,0.5)"), margin: "4px 0" }}>Analysing your goals</span>
              {stage >= 2 && <span style={{ fontSize: "13px", color: "var(--text-dim)" }}>3 goals · 14 tasks identified</span>}
            </div>
          </div>

          {/* Step 3: Solver */}
          <div style={{ display: "flex", gap: "16px", position: "relative", zIndex: 1 }}>
            <div style={{ width: "20px", height: "20px", borderRadius: "50%", background: stage >= 3 ? "#6AFFB8" : (stage === 2 ? "transparent" : "#1a1a24"), border: `2px solid ${stage >= 3 ? "#6AFFB8" : (stage === 2 ? "var(--accent)" : "rgba(255,255,255,0.2)")}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: "2px", position: "relative" }}>
              {stage >= 3 && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}
              {stage === 2 && <div style={{ width: "20px", height: "20px", border: "2px solid transparent", borderTopColor: "var(--accent)", borderRightColor: "var(--accent)", borderRadius: "50%", animation: "spin 1s linear infinite", position: "absolute", top: "-2px", left: "-2px" }} />}
            </div>
            <div style={{ display: "flex", flexDirection: "column", opacity: stage >= 2 ? 1 : 0.4 }}>
              <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", color: stage >= 3 ? "var(--text-muted)" : (stage === 2 ? "var(--accent)" : "rgba(255,255,255,0.3)") }}>
                {stage >= 3 ? "DONE" : (stage === 2 ? "ACTIVE — currently running" : "PENDING")}
              </span>
              <span style={{ fontSize: "15px", fontWeight: 500, color: stage === 2 ? "white" : (stage >= 3 ? "white" : "rgba(255,255,255,0.5)"), margin: "4px 0" }}>Optimising your schedule...</span>
              {stage === 2 && <span style={{ fontSize: "13px", color: "#6b7280" }}>Running constraint solver</span>}
            </div>
          </div>

          {/* Step 4: Traces */}
          <div style={{ display: "flex", gap: "16px", position: "relative", zIndex: 1 }}>
            <div style={{ width: "20px", height: "20px", borderRadius: "50%", background: stage >= 4 ? "#6AFFB8" : (stage === 3 ? "transparent" : "#1a1a24"), border: `2px solid ${stage >= 4 ? "#6AFFB8" : (stage === 3 ? "var(--accent)" : "rgba(255,255,255,0.2)")}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: "2px", position: "relative" }}>
              {stage >= 4 && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}
              {stage === 3 && <div style={{ width: "20px", height: "20px", border: "2px solid transparent", borderTopColor: "var(--accent)", borderRightColor: "var(--accent)", borderRadius: "50%", animation: "spin 1s linear infinite", position: "absolute", top: "-2px", left: "-2px" }} />}
            </div>
            <div style={{ display: "flex", flexDirection: "column", opacity: stage >= 3 ? 1 : 0.4 }}>
              <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.5px", color: stage >= 4 ? "var(--text-muted)" : (stage === 3 ? "var(--accent)" : "rgba(255,255,255,0.3)") }}>
                {stage >= 4 ? "DONE" : (stage === 3 ? "ACTIVE — currently running" : "PENDING")}
              </span>
              <span style={{ fontSize: "15px", fontWeight: 500, color: stage === 3 ? "white" : (stage >= 4 ? "white" : "rgba(255,255,255,0.5)"), margin: "4px 0" }}>Generating reasoning traces</span>
            </div>
          </div>
        </div>

        <p style={{ marginTop: "40px", fontStyle: "italic", color: "rgba(255,255,255,0.3)", fontSize: "13px" }}>
          Chronos never stores your schedule image after processing.
        </p>
      </div>

      <style jsx>{`
        @keyframes pulse {
          0% { transform: scale(0.8); opacity: 0.8; }
          100% { transform: scale(1.5); opacity: 0; }
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </OnboardingContainer>
  )
}
