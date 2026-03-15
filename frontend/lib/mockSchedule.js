// mockSchedule.js — Real data shapes matching ScheduleBlock schema from TRD §3.5

export const GOALS = [
  {
    id: "g1",
    title: "Half Marathon",
    domain: "Fitness",
    color: "#B8F0C8",   // --goal-fitness
    progress: 65,
    subTasks: [
      "Core training miles",
      "Cross-training session",
      "Interval runs",
    ],
  },
  {
    id: "g2",
    title: "iOS App",
    domain: "Professional",
    color: "#D4B8F0",   // --goal-pro
    progress: 40,
    subTasks: [
      "Design core screens",
      "Set up backend",
      "Test user flows",
    ],
  },
  {
    id: "g3",
    title: "ML Paper",
    domain: "Academic",
    color: "#B8D4F0",   // --goal-academic
    progress: 20,
    subTasks: [
      "Source material check",
      "Draft first section",
    ],
  },
]

// Lookup map for quick goal → color/domain resolution
export const GOAL_MAP = Object.fromEntries(GOALS.map((g) => [g.id, g]))

// 8 schedule blocks across Mon–Fri matching spec exactly
// load values: "high" | "medium" | "low"  (from TRD §3.1 CognitiveLoad)
export const SCHEDULE_BLOCKS = [
  {
    id: "b1",
    task_id: "g1_t1",
    goal_id: "g1",
    title: "Core training run",
    day: "Monday",
    start: "08:00",
    end: "09:00",
    load: "high",
    weight: 0.85,
    is_anchor: false,
    reasoning: "Peak energy (85%) — ideal for high-demand work · deadline approaching",
  },
  {
    id: "b2",
    task_id: "g2_t1",
    goal_id: "g2",
    title: "Design core screens",
    day: "Monday",
    start: "09:30",
    end: "11:30",
    load: "high",
    weight: 0.78,
    is_anchor: false,
    reasoning: "Peak energy (80%) — ideal for high-demand work · on track for deadline",
  },
  {
    id: "b3",
    task_id: "g1_t2",
    goal_id: "g1",
    title: "Gym",
    day: "Tuesday",
    start: "07:00",
    end: "08:00",
    load: "medium",
    weight: 0.72,
    is_anchor: true,
    reasoning: "Moderate energy (72%) · recurring anchor — cannot move",
  },
  {
    id: "b4",
    task_id: "g2_t2",
    goal_id: "g2",
    title: "Development meeting",
    day: "Tuesday",
    start: "10:00",
    end: "12:00",
    load: "high",
    weight: 0.88,
    is_anchor: true,
    reasoning: "Peak energy (88%) — deep work window · anchor event",
  },
  {
    id: "b5",
    task_id: "g1_t3",
    goal_id: "g1",
    title: "Cross-training session",
    day: "Wednesday",
    start: "08:00",
    end: "09:00",
    load: "medium",
    weight: 0.74,
    is_anchor: false,
    reasoning: "Moderate energy (74%) — matched to physical task",
  },
  {
    id: "b6",
    task_id: "g2_t3",
    goal_id: "g2",
    title: "Set up backend",
    day: "Wednesday",
    start: "14:00",
    end: "16:00",
    load: "high",
    weight: 0.70,
    is_anchor: false,
    reasoning: "Moderate energy (70%) — scheduled before focus peak · on track",
  },
  {
    id: "b7",
    task_id: "g3_t1",
    goal_id: "g3",
    title: "Source material check",
    day: "Thursday",
    start: "09:00",
    end: "10:00",
    load: "medium",
    weight: 0.65,
    is_anchor: false,
    reasoning: "Moderate energy (65%) — light research task · deadline in 3d",
  },
  {
    id: "b8",
    task_id: "g3_t2",
    goal_id: "g3",
    title: "Draft first section",
    day: "Friday",
    start: "08:00",
    end: "09:30",
    load: "high",
    weight: 0.82,
    is_anchor: false,
    reasoning: "Peak energy (82%) — deep writing session · urgency score 0.91",
  },
]

// Chat messages — exactly 3, no more
export const CHAT_MESSAGES = [
  { id: "m1", role: "user", text: "Move my run to Friday" },
  { id: "m2", role: "ai",   text: "Understood, processing…" },
  { id: "m3", role: "ai",   text: "Done — moved to Friday 7am ✓" },
]
