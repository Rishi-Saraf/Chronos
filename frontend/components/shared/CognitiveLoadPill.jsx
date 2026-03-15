"use client"

/**
 * CognitiveLoadPill — solid fill style from reference HTML
 * HIGH: #ff5e5e bg, MED: #f0a943 bg, LOW: #48b965 bg — all white text
 */
export default function CognitiveLoadPill({ load = "medium" }) {
  const key = (load ?? "medium").toLowerCase()

  const styles = {
    high:   { background: "#ff5e5e", label: "HIGH" },
    medium: { background: "#f0a943", label: "MED"  },
    med:    { background: "#f0a943", label: "MED"  },
    low:    { background: "#48b965", label: "LOW"  },
  }

  const s = styles[key] ?? styles.medium

  return (
    <span
      style={{
        display:      "inline-flex",
        alignItems:   "center",
        padding:      "2px 6px",
        borderRadius: "4px",
        fontSize:     "8px",
        fontWeight:   700,
        letterSpacing:"0.05em",
        background:   s.background,
        color:        "#ffffff",
        userSelect:   "none",
        lineHeight:   1,
        flexShrink:   0,
      }}
    >
      {s.label}
    </span>
  )
}
