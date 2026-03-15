"use client"
import React from "react"

export default function BackgroundBlobs() {
  return (
    <div style={{
      position: "absolute",
      top: 0, left: 0, right: 0, bottom: 0,
      zIndex: -1,
      overflow: "hidden",
      pointerEvents: "none",
      opacity: 0.85
    }}>
      {/* Top-left Purple Blob */}
      <div style={{
        position: "absolute",
        top: "-15%", left: "-10%",
        width: "60vw", height: "60vh",
        background: "radial-gradient(circle, rgba(124, 106, 255, 0.45) 0%, rgba(124, 106, 255, 0) 70%)",
        filter: "blur(90px)",
        borderRadius: "50%",
      }} />
      
      {/* Top-right Pink/Peach Blob */}
      <div style={{
        position: "absolute",
        top: "-10%", right: "-10%",
        width: "50vw", height: "50vh",
        background: "radial-gradient(circle, rgba(235, 135, 155, 0.4) 0%, rgba(235, 135, 155, 0) 70%)",
        filter: "blur(90px)",
        borderRadius: "50%",
      }} />

      {/* Bottom-left Blue Blob */}
      <div style={{
        position: "absolute",
        bottom: "-10%", left: "-5%",
        width: "55vw", height: "55vh",
        background: "radial-gradient(circle, rgba(59, 100, 240, 0.35) 0%, rgba(59, 100, 240, 0) 70%)",
        filter: "blur(100px)",
        borderRadius: "50%",
      }} />

      {/* Bottom-right Red Blob */}
      <div style={{
        position: "absolute",
        bottom: "-15%", right: "-10%",
        width: "55vw", height: "55vh",
        background: "radial-gradient(circle, rgba(255, 106, 106, 0.3) 0%, rgba(255, 106, 106, 0) 70%)",
        filter: "blur(100px)",
        borderRadius: "50%",
      }} />
    </div>
  )
}
