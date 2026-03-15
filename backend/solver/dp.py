from typing import List, Dict, Optional, Tuple
from backend.models.task import Task
from backend.models.profile import UserProfile
from backend.utils import WEEK_SLOTS

def compute_weight(task: Task, start_slot: int, profile: UserProfile, current_slot: int = 0) -> float:
    """
    TRD 11.1 Weight Function W(i, s).
    Composite score for each (task, candidate slot) pair.
    """
    # U: Urgency = clamp(1 - (deadline - now) / WEEK_SLOTS, 0, 1)
    slots_remaining = max(1, task.deadline_slot - current_slot)
    U = max(0.0, min(1.0, 1 - slots_remaining / WEEK_SLOTS))
    
    # E: Energy match = 1 - |A(s) - TLX(i)|
    # UserProfile.energy_at already incorporates NLC soft penalties.
    energy_at_s = profile.energy_at(start_slot)
    E = 1.0 - abs(energy_at_s - task.tlx.composite)
    
    # D: Goal priority
    D = task.priority
    
    # P: Rigidity = 1 - flexibility
    P = 1.0 - task.flexibility
    
    return 0.30*U + 0.35*E + 0.25*D + 0.10*P

def schedule_tasks_dp(tasks: List[Task], domains: Dict[str, set], profile: UserProfile) -> List[Task]:
    """
    Pass 3: Weighted Interval Scheduling using DP + GPI.
    Finds the optimal non-overlapping subset of task placements.
    """
    # 1. Generate all candidate intervals (task_id, start_slot, end_slot, weight)
    # We only consider intervals that are in the pruned domains from AC-3.
    intervals = []
    for task in tasks:
        if task.id in domains:
            for s in domains[task.id]:
                weight = compute_weight(task, s, profile, current_slot=0)
                intervals.append({
                    "task_id": task.id,
                    "start": s,
                    "end": s + task.duration_slots,
                    "weight": weight
                })
    
    if not intervals:
        return tasks

    # Keep only the highest-weight slot per task.
    # This makes standard DP backtrack correct —
    # each task appears exactly once in intervals[].
    best_per_task = {}
    for inv in intervals:
        tid = inv["task_id"]
        if (tid not in best_per_task
                or inv["weight"] > best_per_task[tid]["weight"]):
            best_per_task[tid] = inv
    intervals = list(best_per_task.values())

    # 2. Sort intervals by end time (required for DP)
    intervals.sort(key=lambda x: x["end"])
    n = len(intervals)
    
    # 3. GPI Predecessor Lookup (O(n log n) or O(n) two-pointer)
    p = [0] * (n + 1)
    # Using O(n log n) search for precision
    ends = [inv["end"] for inv in intervals]
    import bisect
    for i in range(1, n + 1):
        # find the rightmost interval j such that intervals[j].end <= intervals[i-1].start
        idx = bisect.bisect_right(ends, intervals[i-1]["start"])
        p[i] = idx # 1-based index

    # 4. DP Recurrence
    # OPT[i] = max(OPT[i-1], weight_i + OPT[p[i]])
    # BUT: We have a constraint that each task_id can only be used ONCE.
    # Standard Weighted Interval Scheduling doesn't have the "unique task" constraint.
    # To handle "one interval per task", this becomes a more complex variation (usually NP-hard).
    # However, TRD 11.3 suggests standard DP + Min-Conflicts repair.
    # We will run the standard DP and the Pass 4 will resolve the "unplaced" or "conflicting" tasks.
    
    opt = [0.0] * (n + 1)
    for i in range(1, n + 1):
        opt[i] = max(opt[i-1], intervals[i-1]["weight"] + opt[p[i]])
        
    # 5. Backtrack to find selected intervals
    selected_indices = []
    i = n
    while i > 0:
        if intervals[i-1]["weight"] + opt[p[i]] >= opt[i-1]:
            selected_indices.append(i - 1)
            i = p[i]
        else:
            i -= 1
            
    # 6. Apply placements
    for idx in selected_indices:
        inv = intervals[idx]
        for t in tasks:
            if t.id == inv["task_id"]:
                t.assigned_start = inv["start"]
                break
                
    return tasks
