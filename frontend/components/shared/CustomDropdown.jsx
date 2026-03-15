"use client"
import { useState, useRef, useEffect } from "react"

export default function CustomDropdown({ 
  value, 
  options, 
  onChange, 
  style, 
  dropdownWidth = "100%", 
  align = "left",
  renderTrigger
}) {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef(null)

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  return (
    <div ref={dropdownRef} style={{ position: "relative", display: "inline-block", ...style }}>
      {/* Trigger Area */}
      <div 
        onClick={() => setIsOpen(!isOpen)}
        style={{ cursor: "pointer", height: "100%", display: "flex", alignItems: "center" }}
      >
        {renderTrigger ? renderTrigger(value, isOpen) : (
          <div style={{
            background: "rgba(0,0,0,0.3)", 
            border: "1px solid rgba(255,255,255,0.1)", 
            color: "white", 
            padding: "8px 12px", 
            borderRadius: "8px", 
            fontSize: "14px", 
            fontWeight: 500,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            width: "100%"
          }}>
            {value}
            <svg 
              width="14" height="14" viewBox="0 0 24 24" fill="none" 
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
              style={{ 
                transform: isOpen ? "rotate(180deg)" : "rotate(0deg)", 
                transition: "transform 0.2s ease" 
              }}
            >
              <polyline points="6 9 12 15 18 9"/>
            </svg>
          </div>
        )}
      </div>

      {/* Popover Menu */}
      {isOpen && (
        <div style={{
          position: "absolute",
          top: "calc(100% + 8px)",
          [align === "right" ? "right" : "left"]: 0,
          width: dropdownWidth,
          background: "#1a1a24",
          border: "1px solid #2a2a38",
          borderRadius: "8px",
          boxShadow: "0 10px 40px rgba(0,0,0,0.6)",
          zIndex: 100,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          padding: "4px"
        }}>
          {options.map((opt) => (
            <div
              key={opt.value}
              onClick={() => {
                onChange(opt.value)
                setIsOpen(false)
              }}
              style={{
                padding: "8px 12px",
                color: opt.value === value ? "white" : "rgba(255,255,255,0.7)",
                fontSize: "14px",
                fontWeight: opt.value === value ? 600 : 400,
                background: opt.value === value ? "rgba(124, 106, 255, 0.15)" : "transparent",
                borderRadius: "4px",
                cursor: "pointer",
                transition: "background 0.15s ease",
              }}
              onMouseEnter={(e) => {
                if (opt.value !== value) e.target.style.background = "rgba(255,255,255,0.05)"
              }}
              onMouseLeave={(e) => {
                if (opt.value !== value) e.target.style.background = "transparent"
              }}
            >
              {opt.label || opt.value}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
