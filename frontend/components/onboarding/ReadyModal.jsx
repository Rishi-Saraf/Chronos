import { useRouter } from "next/navigation"
import { useEffect } from "react"

export default function ReadyModal({ schedule = [] }) {
  const router = useRouter()
  
  // Robust count check with localStorage fallback
  let displayCount = schedule ? schedule.length : 0
  if (displayCount === 0 && typeof window !== 'undefined') {
    const saved = localStorage.getItem('chronos_schedule')
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        displayCount = parsed.length
      } catch (e) {}
    }
  }

  const blockCount = displayCount

  const handleRedirect = () => {
    router.push("/calendar/week")
    // Hard redirect fallback
    setTimeout(() => {
      if (window.location.pathname !== "/calendar/week") {
        window.location.assign("/calendar/week")
      }
    }, 500)
  }

  useEffect(() => {
    console.log("ReadyModal mounted with schedule count:", blockCount);
    // Premium auto-redirect after celebration
    const timer = setTimeout(() => {
      console.log("Auto-redirecting to calendar...");
      handleRedirect()
    }, 3500)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px", alignItems: "center", justifyContent: "center", padding: "40px 0" }}>
      <div style={{ 
        width: "64px", height: "64px", 
        background: "rgba(106, 255, 184, 0.1)", 
        borderRadius: "50%", 
        display: "flex", alignItems: "center", justifyContent: "center",
        boxShadow: "0 0 40px rgba(106, 255, 184, 0.2)",
        animation: "float 3s ease-in-out infinite"
      }}>
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#6AFFB8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
      </div>

      <div style={{ textAlign: "center", maxWidth: "400px" }}>
        <h2 style={{ fontSize: "28px", fontWeight: 700, margin: "0 0 12px", color: "white", letterSpacing: "-0.5px" }}>
          Your week is ready.
        </h2>
        <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "15px", lineHeight: 1.5 }}>
          Chronos has generated <b>{blockCount} events</b> for your week. 
          Conflicts are resolved, energy levels balanced, and goal time provisioned.
        </p>
      </div>

      <div style={{ marginTop: "12px", textAlign: "center" }}>
        <button 
          onClick={handleRedirect}
          style={{ 
            background: "var(--accent)", 
            color: "white", 
            border: "none", 
            padding: "16px 48px", 
            borderRadius: "14px", 
            fontSize: "16px", 
            fontWeight: 600, 
            cursor: "pointer",
            boxShadow: "0 8px 32px rgba(124, 106, 255, 0.3)",
            transition: "all 0.2s"
          }}
          onMouseEnter={(e) => e.currentTarget.style.boxShadow = "0 12px 40px rgba(124, 106, 255, 0.45)"}
          onMouseLeave={(e) => e.currentTarget.style.boxShadow = "0 8px 32px rgba(124, 106, 255, 0.3)"}
        >
          View Schedule →
        </button>
        <p style={{ marginTop: "20px", color: "rgba(255,255,255,0.3)", fontSize: "12px" }}>
          Redirecting automatically in a moment...
        </p>
      </div>

      <style jsx>{`
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
      `}</style>
    </div>
  )
}
