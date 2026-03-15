import { GOAL_MAP } from "@/lib/mockSchedule"


/**
 * GoalColorDot — renders a circle in the goal's locked color.
 * SKILL 12: goal colors are strict, never change.
 */
export default function GoalColorDot({ goalId, size = 10 }) {
  const goal = GOAL_MAP[goalId]
  if (!goal) return null

  // Map goal domain to CSS variable (no hardcoded hex in JSX — use inline var())
  const domainVarMap = {
    Fitness:      "var(--goal-fitness)",
    Professional: "var(--goal-pro)",
    Academic:     "var(--goal-academic)",
  }

  const colorVar = domainVarMap[goal.domain] ?? goal.color

  return (
    <span
      style={{
        display:      "inline-block",
        width:        size,
        height:       size,
        borderRadius: "50%",
        background:   colorVar,
        flexShrink:   0,
      }}
    />
  )
}
