import CalendarLayoutClient from "./CalendarLayoutClient"
import { ThemeProvider } from "@/components/shared/ThemeContext"

export default function CalendarLayout({ children }) {
  return (
    <ThemeProvider>
      <CalendarLayoutClient>
        {children}
      </CalendarLayoutClient>
    </ThemeProvider>
  )
}
