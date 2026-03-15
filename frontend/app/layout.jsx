import { Inter } from "next/font/google"
import "@/styles/globals.css"

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" })

export const metadata = {
  title: "Chronos — AI Schedule Optimizer",
  description: "AI-powered personal scheduling app that converts goals into a conflict-free, energy-aware weekly schedule.",
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={inter.variable}>
      <body style={{ margin: 0, background: "#0d0d14", fontFamily: "var(--font-sans)" }}>
        {children}
      </body>
    </html>
  )
}
