"use client"

import { useState, useRef, useEffect } from "react"
import { CHAT_MESSAGES } from "@/lib/mockSchedule"


/**
 * ChatPanel — matching reference HTML exactly.
 * Dark user bubble (#2b2b35), dark AI bubble (#1f1f26 + border)
 * Pill-shaped input with send button.
 */
export default function ChatPanel() {
  const [input, setInput] = useState("")
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [])

  return (
    <div
      style={{
        display:       "flex",
        flexDirection: "column",
        height:        "100%",
        fontFamily:    "var(--font-sans)",
      }}
    >
      {/* Header */}
      <div style={{ padding: "24px 24px 8px" }}>
        <span
          style={{
            fontSize:    "15px",
            fontWeight:  600,
            color:       "#f1f1f2",
            letterSpacing: "0.01em",
          }}
        >
          Chronos AI
        </span>
      </div>

      {/* Messages */}
      <div
        style={{
          flex:          1,
          overflowY:     "auto",
          padding:       "24px",
          display:       "flex",
          flexDirection: "column",
          gap:           "32px", // Claude has generous spacing between messages
          scrollbarWidth: "none",
        }}
      >
        {CHAT_MESSAGES.map((msg) => (
          <MessageBubble key={msg.id} msg={msg} />
        ))}
        <div ref={bottomRef} style={{ height: "8px" }} />
      </div>

      {/* Input */}
      <div style={{ padding: "0 16px 24px" }}>
        <div
          style={{
            display:      "flex",
            alignItems:   "center",
            background:   "#1C1D21",
            border:       "1px solid #3A3B40",
            borderRadius: "24px",
            height:       "48px",
            paddingLeft:  "16px",
            paddingRight: "6px",
            boxShadow:    "0 4px 12px rgba(0, 0, 0, 0.2)",
          }}
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            style={{
              flex:       1,
              background: "transparent",
              border:     "none",
              outline:    "none",
              fontSize:   "13px",
              color:      "#d1d5db",
              fontFamily: "var(--font-sans)",
            }}
            placeholder=""
          />
          <button
            style={{
              width:          "36px",
              height:         "36px",
              borderRadius:   "50%",
              border:         "none",
              background:     input.length > 0 ? "#f1f1f2" : "#3A3B40",
              display:        "flex",
              alignItems:     "center",
              justifyContent: "center",
              cursor:         input.length > 0 ? "pointer" : "default",
              flexShrink:     0,
              transition:     "background 0.2s",
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke={input.length > 0 ? "#111" : "#a0a0a0"}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="12" y1="19" x2="12" y2="5" />
              <polyline points="5 12 12 5 19 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}

function MessageBubble({ msg }) {
  const isUser = msg.role === "user"
  const isDone = msg.text.toLowerCase().startsWith("done")

  if (isUser) {
    return (
      <div style={{ display: "flex", justifyContent: "flex-end", width: "100%" }}>
        <div
          style={{
            maxWidth:     "85%",
            padding:      "14px 20px",
            borderRadius: "20px",
            background:   "#2A2A2D", // Neutral, soft dark gray like Claude
            color:        "#EDEDED",
            fontSize:     "15px",
            lineHeight:   1.5,
            fontFamily:   "var(--font-sans)",
            letterSpacing: "0.01em",
            boxShadow:    "0 2px 8px rgba(0, 0, 0, 0.1)",
          }}
        >
          {msg.text}
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: "flex", justifyContent: "flex-start", gap: "16px", alignItems: "flex-start", width: "100%" }}>
      {/* AI Avatar */}
      <div
        style={{
          width:        "28px",
          height:       "28px",
          borderRadius: "8px",
          background:   "rgba(124, 106, 255, 0.15)", // Very subtle accent background
          display:      "flex",
          alignItems:   "center",
          justifyContent: "center",
          flexShrink:   0,
          marginTop:    "2px", // Visually center with first line of text
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <polyline points="12 6 12 12 16 14"/>
        </svg>
      </div>
      
      {/* AI Message Content */}
      <div
        style={{
          flex:             1,
          color:            isDone ? "#f1f1f2" : "#a1a1aa", // Much crisper white for finished AI text
          fontSize:         "15px",
          lineHeight:       1.6, // Optimal readability
          fontFamily:       "var(--font-sans)",
          letterSpacing:    "0.015em",
        }}
      >
        <div style={{ display: "inline-block", paddingTop: "5px" }}>
          {msg.text}
          {isDone && (
            <span style={{ display: "inline-block", verticalAlign: "middle", marginLeft: "10px", marginTop: "-2px" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6AFFB8" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
