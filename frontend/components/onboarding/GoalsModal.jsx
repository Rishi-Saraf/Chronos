import { useState } from "react"
import { api } from "@/utils/api"
import OnboardingContainer from "./OnboardingContainer"
import CustomDropdown from "@/components/shared/CustomDropdown"

const DOMAIN_COLORS = {
  Fitness: "#B8F0C8",
  Professional: "#D4B8F0",
  Academic: "#B8D4F0",
  Personal: "#FFB347"
}

export default function GoalsModal({ nextStep, prevStep, goals, setGoals, setDecomposedTasks }) {
  const [loading, setLoading] = useState(false)

  const handleContinue = async () => {
    setLoading(true)
    try {
      const allSubTasks = []
      // Decompose each goal
      for (const goal of goals) {
        const response = await api.post('/onboard/goals', {
          raw_text: goal.title,
          domain: goal.domain,
          priority: goal.priority / 100, // Normalize to 0-1 range
          deadline_days: goal.deadline_days || 14
        })
        
        if (response.status === 'success') {
          // The backend returns a list of sub-tasks. We need to assign goal_id and domain to them.
          const subTasks = response.decomposition.sub_tasks.map(st => ({
            ...st,
            goal_id: goal.id,
            goal_domain: goal.domain
          }))
          allSubTasks.push(...subTasks)
        }
      }
      setDecomposedTasks(allSubTasks)
      nextStep()
    } catch (error) {
      alert("Failed to decompose goals. Please try again.")
    } finally {
      setLoading(false)
    }
  }
  const handleUpdate = (id, field, value) => {
    setGoals(goals.map(g => g.id === id ? { ...g, [field]: value } : g))
  }

  const handleRemove = (id) => {
    setGoals(goals.filter(g => g.id !== id))
  }

  const handleAdd = () => {
    const newId = `g${Date.now()}`
    setGoals([...goals, { id: newId, title: "", domain: "Professional", priority: 80, deadline_days: 14 }])
  }

  return (
    <>
    <style dangerouslySetInnerHTML={{__html: `
      .custom-slider {
        -webkit-appearance: none;
        appearance: none;
        width: 100px;
        height: 6px;
        background: rgba(255, 255, 255, 0.1);
        border-radius: 4px;
        outline: none;
      }
      .custom-slider::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        cursor: pointer;
        box-shadow: 0 0 10px rgba(0,0,0,0.5);
      }
    `}} />
    <OnboardingContainer 
      step={1} 
      totalSteps={5}
      stepName="Your Goals"
      title="What do you want to achieve?"
      description="Add your goals. The more specific you are, the better Chronos can plan for you."
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
        
        {/* Goal Cards */}
        {goals.map((g) => {
          const color = DOMAIN_COLORS[g.domain] || "#ffffff";
          return (
            <div key={g.id} style={{ 
              background: "rgba(255, 255, 255, 0.03)", 
              border: `1px solid ${color}44`, // Subtler border with color
              borderRadius: "20px", 
              padding: "24px",
              position: "relative",
              boxShadow: `0 8px 32px rgba(0, 0, 0, 0.2), inset 0 0 12px ${color}11`,
            }}>
              {/* Close "X" */}
              <button 
                onClick={() => handleRemove(g.id)}
                style={{ position: "absolute", top: "12px", right: "12px", background: "none", border: "none", color: "rgba(255,255,255,0.4)", cursor: "pointer", fontSize: "14px" }}
              >
                ✕
              </button>

              {/* Title Input */}
              <input 
                value={g.title} 
                onChange={(e) => handleUpdate(g.id, "title", e.target.value)}
                placeholder="e.g. Run a half marathon in 8 weeks"
                style={{ 
                  width: "90%", background: "transparent", border: "none", 
                  color: "white", fontSize: "16px", fontWeight: 500, outline: "none",
                  marginBottom: "24px", display: "block"
                }}
              />

              <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                {/* Domain Pill / Dropdown */}
                <CustomDropdown
                  value={g.domain}
                  options={[
                    { value: "Fitness" },
                    { value: "Professional" },
                    { value: "Academic" },
                    { value: "Personal" }
                  ]}
                  onChange={(val) => handleUpdate(g.id, "domain", val)}
                  dropdownWidth="140px"
                  renderTrigger={(val, isOpen) => (
                    <div style={{ 
                      background: color, color: "#1a1a24", 
                      padding: "4px 12px", borderRadius: "100px", fontSize: "13px", 
                      fontWeight: 600, display: "flex", alignItems: "center", gap: "6px",
                      opacity: isOpen ? 0.8 : 1, transition: "opacity 0.2s"
                    }}>
                      {val}
                    </div>
                  )}
                />

                <span style={{ color: "var(--text-muted)", fontSize: "13px", marginLeft: "auto" }}>Priority</span>
                
                {/* Priority Slider */}
                <input 
                  type="range"
                  className="custom-slider"
                  min="0" max="100"
                  value={g.priority}
                  onChange={(e) => handleUpdate(g.id, "priority", parseInt(e.target.value))}
                  style={{ 
                    '--thumb-color': color,
                    background: `linear-gradient(to right, ${color} ${g.priority}%, rgba(255,255,255,0.1) ${g.priority}%)`
                  }}
                />
                <style dangerouslySetInnerHTML={{__html: `
                  input[type=range].custom-slider::-webkit-slider-thumb {
                    background: var(--thumb-color);
                  }
                `}} />
                
                <span style={{ color: "var(--text-muted)", fontSize: "13px", width: "30px", textAlign: "right" }}>
                  {g.priority}%
                </span>
              </div>
            </div>
          )
        })}

        {/* Add Another Goal Button */}
        <button 
          onClick={handleAdd}
          style={{ 
            width: "100%", background: "rgba(124, 106, 255, 0.03)", 
            border: "1.5px dashed rgba(124, 106, 255, 0.25)", 
            color: "var(--accent)", padding: "18px 24px", borderRadius: "18px", 
            fontSize: "15px", fontWeight: 600, cursor: "pointer",
            transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
            display: "flex", alignItems: "center", justifyContent: "center", gap: "8px"
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "rgba(124, 106, 255, 0.08)"
            e.currentTarget.style.borderColor = "rgba(124, 106, 255, 0.45)"
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "rgba(124, 106, 255, 0.03)"
            e.currentTarget.style.borderColor = "rgba(124, 106, 255, 0.25)"
          }}
        >
          <span style={{ fontSize: "20px", marginTop: "-2px" }}>+</span> Add another goal
        </button>

        {/* Footer Buttons */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "32px" }}>
          <button 
            onClick={prevStep}
            style={{ 
              background: "#2a2a38", 
              border: "1px solid rgba(255,255,255,0.05)", 
              color: "white", 
              padding: "12px 24px", 
              borderRadius: "12px", 
              fontSize: "15px", 
              fontWeight: 500, 
              cursor: "pointer",
              transition: "all 0.2s"
            }}
            onMouseEnter={(e) => e.currentTarget.style.background = "#353545"}
            onMouseLeave={(e) => e.currentTarget.style.background = "#2a2a38"}
          >
            Back
          </button>
          <button 
            onClick={handleContinue}
            disabled={loading || goals.length === 0 || goals.some(g => !g.title.trim())}
            style={{ 
              background: (goals.length > 0 && !goals.some(g => !g.title.trim())) ? "var(--accent)" : "#2a2a38", 
              color: "white", border: "none", 
              padding: "12px 28px", borderRadius: "12px", fontSize: "15px", 
              fontWeight: 600, cursor: (goals.length > 0 && !goals.some(g => !g.title.trim())) ? "pointer" : "not-allowed",
              opacity: (goals.length > 0 && !goals.some(g => !g.title.trim())) ? 1 : 0.5,
              transition: "all 0.2s",
              boxShadow: (goals.length > 0 && !goals.some(g => !g.title.trim())) ? "0 8px 20px rgba(124, 106, 255, 0.25)" : "none",
              display: "flex",
              alignItems: "center",
              gap: "8px"
            }}
          >
            {loading ? "Decomposing..." : "Continue →"}
          </button>
        </div>

      </div>
    </OnboardingContainer>
    </>
  )
}
