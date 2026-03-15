"use client"
import OnboardingContainer from "./OnboardingContainer"

export default function WelcomeModal({ nextStep }) {
  return (
    <OnboardingContainer showHeader={false} step={0} totalSteps={0}>
      <div style={{ padding: "48px 40px", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
        
        {/* Top Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "40px" }}>
          <div style={{ 
            width: "36px", height: "36px", 
            borderRadius: "50%", 
            border: "1.5px dashed rgba(124, 106, 255, 0.8)", 
            display: "flex", alignItems: "center", justifyContent: "center",
            color: "var(--accent)"
          }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <polyline points="12 6 12 12 16 14"/>
            </svg>
          </div>
          <span style={{ fontSize: "28px", fontWeight: 500, color: "white", letterSpacing: "0.5px" }}>Chronos</span>
        </div>

        {/* Text */}
        <h1 style={{ fontSize: "36px", fontWeight: 700, margin: "0 0 16px", color: "white", letterSpacing: "-0.5px" }}>
          Schedule your goals.
        </h1>
        <p style={{ margin: "0 0 40px", color: "var(--text-muted)", fontSize: "16px", lineHeight: 1.5, padding: "0 16px" }}>
          Chronos reads your existing schedule, breaks down your goals into tasks, and builds you a conflict-free week — automatically.
        </p>

        {/* Decorative Graphic — Animated Bars */}
        <div style={{ 
          width: "100%", height: "180px", 
          background: "linear-gradient(180deg, rgba(26, 26, 36, 0.4) 0%, rgba(26, 26, 36, 0.8) 100%)", 
          borderRadius: "24px", border: "1px solid rgba(255,255,255,0.06)", 
          marginBottom: "32px", position: "relative", overflow: "hidden",
          display: "flex", alignItems: "flex-end", justifyContent: "center", paddingBottom: "24px",
          gap: "12px"
        }}>
          {/* Bar Chart Visualization */}
          <div style={{ width: "24px", height: "40px", background: "#B8F0C8", borderRadius: "6px", opacity: 0.8, boxShadow: "0 4px 12px rgba(184, 240, 200, 0.2)" }} />
          <div style={{ width: "24px", height: "70px", background: "#B8F0C8", borderRadius: "6px", boxShadow: "0 4px 12px rgba(184, 240, 200, 0.3)" }} />
          <div style={{ width: "24px", height: "30px", background: "#D4B8F0", borderRadius: "6px", opacity: 0.8, boxShadow: "0 4px 12px rgba(212, 184, 240, 0.2)" }} />
          <div style={{ width: "24px", height: "60px", background: "#D4B8F0", borderRadius: "6px", boxShadow: "0 4px 12px rgba(212, 184, 240, 0.3)" }} />
          <div style={{ width: "24px", height: "35px", background: "#B8D4F0", borderRadius: "6px", opacity: 0.8, boxShadow: "0 4px 12px rgba(184, 212, 240, 0.2)" }} />
          <div style={{ width: "24px", height: "65px", background: "#B8D4F0", borderRadius: "6px", boxShadow: "0 4px 12px rgba(184, 212, 240, 0.3)" }} />
          
          {/* Bottom fade */}
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "40px", background: "linear-gradient(to top, #1a1a24, transparent)" }} />
        </div>

        {/* Value Pills */}
        <div style={{ display: "flex", gap: "12px", marginBottom: "40px", width: "100%" }}>
          <ValuePill icon={<EnergyIcon />} label="Energy-aware" />
          <ValuePill icon={<LockIcon />} label="Conflict-free" />
          <ValuePill icon={<GoalIcon />} label="Goal-first" />
        </div>

        {/* CTA */}
        <button 
          onClick={nextStep}
          style={{ 
            width: "100%", 
            background: "var(--accent)", 
            color: "white", 
            border: "none", 
            padding: "18px 24px", 
            borderRadius: "14px", 
            fontSize: "16px", 
            fontWeight: 600, 
            cursor: "pointer",
            boxShadow: "0 8px 24px rgba(124, 106, 255, 0.3)",
            display: "flex", 
            justifyContent: "center", 
            alignItems: "center", 
            gap: "10px",
            transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.boxShadow = "0 12px 32px rgba(124, 106, 255, 0.4)"
            e.currentTarget.style.transform = "translateY(-1px)"
            e.currentTarget.style.filter = "brightness(1.1)"
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.boxShadow = "0 8px 24px rgba(124, 106, 255, 0.3)"
            e.currentTarget.style.transform = "translateY(0)"
            e.currentTarget.style.filter = "none"
          }}
        >
          Get Started <span style={{ fontSize: "18px", opacity: 0.8 }}>→</span>
        </button>

        <p style={{ margin: "24px 0 0", color: "var(--text-dim)", fontSize: "13px" }}>
          Takes about 3 minutes • No credit card required
        </p>

      </div>
    </OnboardingContainer>
  )
}

function ValuePill({ icon, label }) {
  return (
    <div style={{ 
      flex: 1, 
      padding: "16px 8px", 
      background: "rgba(255, 255, 255, 0.03)", 
      border: "1px solid rgba(255, 255, 255, 0.08)", 
      borderRadius: "18px", 
      color: "white", 
      display: "flex", 
      alignItems: "center", 
      justifyContent: "center", 
      gap: "8px", 
      transition: "all 0.2s" 
    }}>
      {icon}
      <span style={{ fontSize: "13px", fontWeight: 500, whiteSpace: "nowrap", opacity: 0.9 }}>{label}</span>
    </div>
  )
}

function EnergyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFB347" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
    </svg>
  )
}

function LockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFB347" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
      <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
    </svg>
  )
}

function GoalIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FF6A6A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
      <circle cx="12" cy="12" r="6"/>
      <circle cx="12" cy="12" r="2"/>
    </svg>
  )
}
