"use client"
import { useState } from "react"
import WelcomeModal from "@/components/onboarding/WelcomeModal"
import GoalsModal from "@/components/onboarding/GoalsModal"
import ConstraintsModal from "@/components/onboarding/ConstraintsModal"
import UploadModal from "@/components/onboarding/UploadModal"
import ProcessingModal from "@/components/onboarding/ProcessingModal"
import ReadyModal from "@/components/onboarding/ReadyModal"
import OnboardingContainer from "@/components/onboarding/OnboardingContainer"
import BackgroundBlobs from "@/components/shared/BackgroundBlobs"
import BackgroundGrid from "@/components/shared/BackgroundGrid"
import CalendarLayoutClient from "@/app/calendar/CalendarLayoutClient"
import WeekView from "@/components/calendar/WeekView"
import { ThemeProvider } from "@/components/shared/ThemeContext"

export default function OnboardingFlow() {
  const [step, setStep] = useState(0) // Start at 0 for Welcome
  
  // Data State
  const [goals, setGoals] = useState([
    { id: "g1", title: "Run a half marathon in 8 weeks", domain: "Fitness", priority: 80, deadline_days: 14 }
  ])
  const [decomposedTasks, setDecomposedTasks] = useState([])
  const [profile, setProfile] = useState({
    sleep_start: 92, // 11:00 PM
    sleep_end: 28,   // 07:00 AM
    peak_slots: [],
    blocked_slots: [],
    nlc_blocked_slots: [],
    nlc_soft_penalty_slots: {},
    energy_matrix: []
  })
  const [constraints, setConstraints] = useState([])
  const [anchorTasks, setAnchorTasks] = useState([])
  const [finalSchedule, setFinalSchedule] = useState([])
  const [scheduleFile, setScheduleFile] = useState(null)

  const nextStep = () => {
    console.log("Advancing from step", step, "to", step + 1);
    setStep(prev => prev + 1);
  }
  const prevStep = () => setStep(prev => prev - 1)

  return (
    <ThemeProvider>
      <div style={{ 
        position: "relative", 
        width: "100%", 
        minHeight: "100vh", 
        background: "#0d0d14",
        overflow: "hidden" 
      }}>
        {/* ── BACKGROUND ── */}
        <div style={{ 
          position: "absolute", 
          top: 0, left: 0, right: 0, bottom: 0, 
          zIndex: 0, 
          pointerEvents: "none",
          background: "radial-gradient(circle at 20% 30%, rgba(124, 106, 255, 0.15) 0%, transparent 50%), radial-gradient(circle at 80% 70%, rgba(106, 255, 184, 0.1) 0%, transparent 50%)",
          filter: "blur(40px)"
        }} />
        <BackgroundGrid />
        <BackgroundBlobs />
        
        {/* ── CONTENT ── */}
        <div style={{ position: "relative", zIndex: 10 }}>
          {step === 0 && <WelcomeModal nextStep={nextStep} />}
          
          {step === 1 && (
            <GoalsModal 
              nextStep={nextStep} 
              prevStep={prevStep}
              goals={goals} 
              setGoals={setGoals}
              setDecomposedTasks={setDecomposedTasks}
            />
          )}
          
          {step === 2 && (
            <ConstraintsModal 
              nextStep={nextStep} 
              prevStep={prevStep}
              profile={profile}
              setProfile={setProfile}
              constraints={constraints}
              setConstraints={setConstraints}
            />
          )}

          {step === 3 && (
            <UploadModal 
              nextStep={nextStep} 
              prevStep={prevStep}
              scheduleFile={scheduleFile}
              setScheduleFile={setScheduleFile}
              setAnchorTasks={setAnchorTasks}
            />
          )}

          {step === 4 && (
            <ProcessingModal 
              nextStep={nextStep} 
              goals={goals}
              decomposedTasks={decomposedTasks}
              profile={profile}
              constraints={constraints}
              anchors={anchorTasks}
              setFinalSchedule={setFinalSchedule}
            />
          )}

          {step === 5 && (
            <OnboardingContainer showHeader={false} step={5} totalSteps={5}>
              <ReadyModal schedule={finalSchedule} />
            </OnboardingContainer>
          )}
        </div>
      </div>
    </ThemeProvider>
  )
}
