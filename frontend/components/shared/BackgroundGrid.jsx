"use client"
import React from "react"

export default function BackgroundGrid() {
  return (
    <div style={{
      position: "fixed",
      top: 0, left: 0, right: 0, bottom: 0,
      zIndex: -2,
      pointerEvents: "none",
      opacity: 0.15,
      backgroundSize: "40px 40px",
      backgroundImage: `
        linear-gradient(to right, rgba(255, 255, 255, 0.05) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(255, 255, 255, 0.05) 1px, transparent 1px)
      `
    }} />
  )
}
