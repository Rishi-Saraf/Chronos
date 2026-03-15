import { useState } from "react"
import { api } from "@/utils/api"
import { timeToSlot } from "@/utils/time"
import OnboardingContainer from "./OnboardingContainer"
import CustomDropdown from "@/components/shared/CustomDropdown"

export default function ConstraintsModal({ nextStep, prevStep, profile, setProfile, constraints, setConstraints }) {
  const [customText, setCustomText] = useState("")
  const [isParsing, setIsParsing] = useState(false)
  
  const [bedtime, setBedtime] = useState("11:00 PM")
  const [wakeUp, setWakeUp] = useState("07:00 AM")
  const [peakFocus, setPeakFocus] = useState("09:00 AM - 12:00 PM")
  const [activeDays, setActiveDays] = useState([0, 1, 2, 3, 4])
  
  const weekDays = ["M", "T", "W", "T", "F", "S", "S"]

  const handleAddConstraint = async () => {
    if (!customText.trim()) return;
    setIsParsing(true);
    try {
      const response = await api.post('/onboard/constraints', { constraint_text: customText });
      if (response.status === 'success') {
        setConstraints([...constraints, {
          ...response.parsed_constraint,
          id: `nlc_${Date.now()}`,
          raw_text: customText
        }]);
        setCustomText("");
      }
    } catch (error) {
      alert("Failed to parse constraint. Please try again.");
    } finally {
      setIsParsing(false);
    }
  };

  const handleRemoveConstraint = (index) => {
    setConstraints(constraints.filter((_, i) => i !== index));
  };

  const handleContinue = () => {
    const sleep_start = timeToSlot(bedtime);
    const sleep_end = timeToSlot(wakeUp);
    
    const [startStr, endStr] = peakFocus.split(' - ');
    const peak_start = timeToSlot(startStr);
    const peak_end = timeToSlot(endStr);
    const peak_slots = [];
    for (let i = peak_start; i < peak_end; i++) {
      peak_slots.push(i);
    }

    setProfile({
      ...profile,
      sleep_start,
      sleep_end,
      peak_slots,
      active_days: activeDays
    });
    
    nextStep();
  };

  return (
    <OnboardingContainer 
      step={2} 
      totalSteps={5}
      stepName="Your Constraints"
      title="When can you work?"
      description="Set your boundaries. Chronos will never schedule outside them."
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
        
        {/* Sleep Schedule */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingBottom: "24px", borderBottom: "1px solid #2a2a38" }}>
          <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
            <span style={{ fontSize: "20px", opacity: 0.8 }}>🌙</span>
            <span style={{ color: "white", fontSize: "16px", fontWeight: 500 }}>Sleep Schedule</span>
          </div>
          <div style={{ display: "flex", gap: "24px", alignItems: "center" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <span style={{ color: "var(--text-dim)", fontSize: "14px", fontWeight: 500 }}>Bedtime</span>
              <CustomDropdown 
                value={bedtime}
                options={[
                  {value: "09:00 PM"}, {value: "10:00 PM"}, {value: "11:00 PM"}, 
                  {value: "12:00 AM"}, {value: "01:00 AM"}, {value: "02:00 AM"}
                ]}
                onChange={setBedtime}
                dropdownWidth="130px"
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <span style={{ color: "var(--text-dim)", fontSize: "14px", fontWeight: 500 }}>Wake up</span>
              <CustomDropdown 
                value={wakeUp}
                options={[
                  {value: "05:00 AM"}, {value: "06:00 AM"}, {value: "07:00 AM"}, 
                  {value: "08:00 AM"}, {value: "09:00 AM"}, {value: "10:00 AM"}
                ]}
                onChange={setWakeUp}
                dropdownWidth="130px"
              />
            </div>
          </div>
        </div>

        {/* Peak Focus Window */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", paddingBottom: "24px", borderBottom: "1px solid #2a2a38" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#D4B8F0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.8 }}>
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
              </svg>
              <span style={{ color: "white", fontSize: "16px", fontWeight: 500 }}>Peak Focus Window</span>
            </div>
            <CustomDropdown 
              value={peakFocus}
              options={[
                {value: "06:00 AM - 09:00 AM"},
                {value: "09:00 AM - 12:00 PM"}, 
                {value: "01:00 PM - 04:00 PM"}, 
                {value: "06:00 PM - 09:00 PM"},
                {value: "09:00 PM - 12:00 AM"}
              ]}
              onChange={setPeakFocus}
              dropdownWidth="220px"
              align="right"
            />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
            <span style={{ color: "var(--text-dim)" }}>Deep work scheduled here</span>
            <span style={{ color: "var(--accent)", fontWeight: 500 }}>3 hours protected daily</span>
          </div>
        </div>

        {/* Custom Constraints */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", paddingBottom: "24px", borderBottom: "1px solid #2a2a38" }}>
          <div style={{ display: "flex", gap: "12px", alignItems: "flex-start" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginTop: "2px" }}>
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                <span style={{ color: "white", fontSize: "16px", fontWeight: 500 }}>Custom Constraints</span>
                <span style={{ background: "rgba(59, 130, 246, 0.2)", color: "#93c5fd", padding: "2px 6px", borderRadius: "4px", fontSize: "10px", fontWeight: 700, letterSpacing: "0.5px" }}>NEW</span>
              </div>
              <p style={{ margin: "0 0 12px", color: "var(--text-muted)", fontSize: "13px" }}>
                Describe anything that affects your time in plain English.
              </p>
              <div style={{ display: "flex", gap: "12px", marginBottom: "16px" }}>
                <input 
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleAddConstraint()}
                  placeholder="e.g. 1 hour travelling to college each side..."
                  style={{ flex: 1, background: "transparent", border: "none", color: "white", fontSize: "14px", outline: "none", borderBottom: "1px dashed rgba(255,255,255,0.2)", paddingBottom: "8px" }}
                />
                <button 
                  onClick={handleAddConstraint}
                  disabled={isParsing || !customText.trim()}
                  style={{ background: "transparent", border: "none", color: "var(--accent)", fontSize: "14px", fontWeight: 600, cursor: "pointer", opacity: isParsing ? 0.5 : 1 }}
                >
                  {isParsing ? "Parsing..." : "+ Add"}
                </button>
              </div>

              {/* Parsed NLC Pills */}
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {constraints.map((nlc, idx) => (
                  <div key={idx} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", background: "rgba(124, 106, 255, 0.15)", border: "1px solid rgba(124, 106, 255, 0.3)", padding: "8px 12px", borderRadius: "8px", width: "fit-content" }}>
                      <span>{nlc.nlc_type === 'hard_block' ? '🚫' : '💡'}</span>
                      <span style={{ color: "white", fontSize: "13px", fontWeight: 500 }}>{nlc.interpretation}</span>
                      <span 
                        onClick={() => handleRemoveConstraint(idx)}
                        style={{ color: "rgba(255,255,255,0.4)", fontSize: "12px", cursor: "pointer", marginLeft: "4px" }}
                      >
                        ✕
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Active Days */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#D4B8F0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.8 }}>
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
              <line x1="16" y1="2" x2="16" y2="6"/>
              <line x1="8" y1="2" x2="8" y2="6"/>
              <line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
            <span style={{ color: "white", fontSize: "16px", fontWeight: 500 }}>Active Days</span>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            {weekDays.map((d, index) => {
              const isActive = activeDays.includes(index);
              return (
                <div 
                  key={`${d}-${index}`}
                  onClick={() => toggleDay(index)}
                  style={{ 
                    width: "36px", 
                    height: "36px",
                    borderRadius: "12px", // Squircle-ish
                    background: isActive ? "var(--accent)" : "rgba(255,255,255,0.03)", 
                    border: isActive ? "1px solid var(--accent)" : "1px solid rgba(255,255,255,0.1)",
                    color: isActive ? "white" : "rgba(255,255,255,0.4)", 
                    display: "flex", 
                    alignItems: "center", 
                    justifyContent: "center", 
                    fontSize: "13px", 
                    fontWeight: 600,
                    cursor: "pointer",
                    transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
                    boxShadow: isActive ? "0 4px 12px rgba(124, 106, 255, 0.3)" : "none"
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) e.currentTarget.style.background = "rgba(255,255,255,0.08)"
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) e.currentTarget.style.background = "rgba(255,255,255,0.03)"
                  }}
                >
                  {d}
                </div>
              )
            })}
          </div>
        </div>

      </div>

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
          style={{ 
            background: "var(--accent)", color: "white", border: "none", 
            padding: "12px 28px", borderRadius: "12px", fontSize: "15px", 
            fontWeight: 600, cursor: "pointer",
            boxShadow: "0 8px 20px rgba(124, 106, 255, 0.25)",
            transition: "all 0.2s"
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "translateY(-1px)"
            e.currentTarget.style.boxShadow = "0 10px 24px rgba(124, 106, 255, 0.35)"
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "translateY(0)"
            e.currentTarget.style.boxShadow = "0 8px 20px rgba(124, 106, 255, 0.25)"
          }}
        >
          Continue →
        </button>
      </div>

    </OnboardingContainer>
  )
}
