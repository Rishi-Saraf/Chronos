import { useState } from "react"
import { api } from "@/utils/api"
import OnboardingContainer from "./OnboardingContainer"

export default function UploadModal({ nextStep, prevStep, scheduleFile, setScheduleFile, setAnchorTasks }) {
  const [dragActive, setDragActive] = useState(false)
  const [isExtracting, setIsExtracting] = useState(false)

  const handleContinue = async () => {
    setIsExtracting(true)
    try {
      // Small timeout to make it feel like it's processing
      await new Promise(r => setTimeout(r, 1000))
      
      const response = await api.post('/onboard/upload', {
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
      })
      if (response.status === 'success') {
        setAnchorTasks(response.anchor_tasks)
      }
      nextStep()
    } catch (error) {
      console.error(error)
      alert("Failed to extract schedule. Please try again.")
    } finally {
      setIsExtracting(false)
    }
  }

  return (
    <OnboardingContainer 
      step={3} 
      totalSteps={5}
      stepName="Existing Schedule"
      title="What does your week already look like?"
      description="Upload a screenshot of your current calendar or planner. Any format works — we'll read it."
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
        
        {/* Dropzone */}
        <div 
          style={{
            width: "100%",
            height: "160px",
            border: `1.5px dashed ${dragActive ? "var(--accent)" : "rgba(124, 106, 255, 0.4)"}`,
            borderRadius: "16px",
            background: dragActive ? "rgba(124, 106, 255, 0.05)" : "transparent",
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            gap: "16px", transition: "all 0.2s", cursor: "pointer", position: "relative"
          }}
          onClick={() => {
            // Fake upload for demo
            setScheduleFile({ name: "schedule_dec.png", size: "2.4 MB" })
          }}
        >
          {/* Premium Upload Icon */}
          <div style={{
            width: "56px", height: "56px",
            background: "linear-gradient(135deg, rgba(124, 106, 255, 0.15) 0%, rgba(124, 106, 255, 0.05) 100%)",
            border: "1px solid rgba(124, 106, 255, 0.2)",
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: dragActive ? "0 0 0 4px rgba(124, 106, 255, 0.1)" : "0 8px 24px rgba(124, 106, 255, 0.05)",
            transition: "all 0.2s"
          }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </div>

          <div style={{ textAlign: "center" }}>
            <span style={{ color: "white", fontSize: "16px", fontWeight: 500, display: "block", marginBottom: "8px" }}>
              Drop your schedule here
            </span>
            <span style={{ color: "rgba(255,255,255,0.6)", fontSize: "14px" }}>or click to browse</span>
          </div>
          <span style={{ color: "rgba(255,255,255,0.3)", fontSize: "12px", letterSpacing: "1px", fontWeight: 600 }}>PNG · JPG · PDF</span>
        </div>

        {/* Success State Card */}
        {scheduleFile && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "rgba(0,0,0,0.2)", border: "1px solid rgba(106, 255, 184, 0.3)", borderRadius: "16px", padding: "16px 20px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{ width: "36px", height: "36px", background: "white", borderRadius: "8px", overflow: "hidden", display: "flex", flexWrap: "wrap", opacity: 0.9 }}>
                {/* Fake thumbnail mosaic */}
                <div style={{ width: "50%", height: "50%", background: "#B8F0C8" }} />
                <div style={{ width: "50%", height: "50%", background: "#D4B8F0" }} />
                <div style={{ width: "50%", height: "50%", background: "#B8D4F0" }} />
                <div style={{ width: "50%", height: "50%", background: "#FFB347" }} />
              </div>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ color: "white", fontSize: "14px", fontWeight: 500 }}>{scheduleFile.name}</span>
                <span style={{ color: "var(--text-dim)", fontSize: "12px" }}>{scheduleFile.size}</span>
              </div>
            </div>
            
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                <div style={{ width: "20px", height: "20px", borderRadius: "50%", background: "#6AFFB8", color: "#000", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "2px" }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
                <span style={{ color: "#6AFFB8", fontSize: "11px", fontWeight: 600 }}>6 events detected</span>
              </div>
              <button onClick={() => setScheduleFile(null)} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.3)", cursor: "pointer" }}>✕</button>
            </div>
          </div>
        )}

        {/* Eye Icon Info */}
        <div style={{ display: "flex", alignItems: "center", gap: "16px", padding: "16px", background: "rgba(124, 106, 255, 0.05)", borderRadius: "12px", border: "1px solid rgba(124, 106, 255, 0.2)" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
            <circle cx="12" cy="12" r="3"/>
          </svg>
          <span style={{ color: "rgba(255,255,255,0.7)", fontSize: "13px", lineHeight: 1.4 }}>
            Chronos AI will confirm each detected event before adding it to your schedule.
          </span>
        </div>

        {/* Action Buttons */}
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", position: "relative" }}>
          <div style={{ textAlign: "center" }}>
            <button 
              onClick={() => { setScheduleFile(null); nextStep() }}
              style={{ background: "transparent", border: "none", color: "rgba(255,255,255,0.5)", fontSize: "14px", fontWeight: 500, cursor: "pointer" }}
            >
              Skip — I'll start from scratch
            </button>
          </div>
          
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "16px" }}>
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
              disabled={isExtracting}
              style={{ 
                background: "var(--accent)", color: "white", border: "none", 
                padding: "12px 28px", borderRadius: "12px", fontSize: "15px", 
                fontWeight: 600, cursor: isExtracting ? "not-allowed" : "pointer",
                boxShadow: scheduleFile ? "0 8px 20px rgba(124, 106, 255, 0.25)" : "none",
                transition: "all 0.2s",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                opacity: isExtracting ? 0.7 : 1
              }}
              onMouseEnter={(e) => { 
                if (scheduleFile && !isExtracting) {
                  e.currentTarget.style.transform = "translateY(-1px)"
                  e.currentTarget.style.boxShadow = "0 10px 24px rgba(124, 106, 255, 0.35)"
                }
              }}
              onMouseLeave={(e) => { 
                if (scheduleFile && !isExtracting) {
                  e.currentTarget.style.transform = "translateY(0)"
                  e.currentTarget.style.boxShadow = "0 8px 20px rgba(124, 106, 255, 0.25)"
                }
              }}
            >
              {isExtracting ? "Extracting..." : "Continue →"}
            </button>
          </div>
        </div>

      </div>
    </OnboardingContainer>
  )
}
