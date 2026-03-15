"use client"

export default function OnboardingContainer({ 
  children, 
  step, 
  totalSteps, 
  stepName, 
  title, 
  description,
  showHeader = true 
}) {
  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      minHeight: "100vh",
      width: "100%",
      position: "relative",
      fontFamily: "var(--font-sans)",
      zIndex: 10
    }}>
      {/* ── CARD ── */}
      <div style={{
        width: "100%",
        maxWidth: "480px",
        background: "#1a1a24",
        border: "1px solid rgba(255, 255, 255, 0.08)",
        borderRadius: "24px",
        boxShadow: "0 20px 50px rgba(0, 0, 0, 0.5)",
        position: "relative",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        animation: "slideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1)"
      }}>
        <style dangerouslySetInnerHTML={{__html: `
          @keyframes slideUp {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
          }
        `}} />
        {showHeader && (
          <div style={{ padding: "32px 32px 16px", display: "flex", flexDirection: "column", gap: "32px" }}>
            {/* Top Row: Logo + Pips */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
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
              
              {/* Progress Pips */}
              {totalSteps > 0 && (
                <div style={{ display: "flex", gap: "6px" }}>
                  {Array.from({ length: totalSteps }).map((_, i) => {
                    const isActive = i + 1 === step;
                    return (
                      <div 
                        key={i} 
                        style={{
                          width: isActive ? "20px" : "8px", 
                          height: "8px",
                          borderRadius: "4px",
                          background: isActive ? "var(--accent)" : "transparent",
                          border: isActive ? "none" : "1px solid #2a2a38",
                          transition: "all 0.3s ease",
                        }}
                      />
                    )
                  })}
                </div>
              )}
            </div>

            {/* Title Block */}
            <div>
              <div style={{ color: "var(--text-muted)", fontSize: "13px", marginBottom: "8px", fontWeight: 500 }}>
                Step {step} of {totalSteps} — {stepName}
              </div>
              <h2 style={{ fontSize: "28px", fontWeight: 600, margin: "0 0 8px", color: "white", letterSpacing: "-0.5px", lineHeight: 1.2 }}>
                {title}
              </h2>
              {description && (
                <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "14px", lineHeight: 1.5 }}>
                  {description}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Child Content */}
        <div style={{ padding: showHeader ? "0 32px 32px" : "0" }}>
          {children}
        </div>
      </div>
    </div>
  )
}
