import random
from typing import List, Dict, Set, Tuple
from backend.models.task import Task
from backend.models.profile import UserProfile
from backend.utils import SLOTS_PER_DAY, WEEK_SLOTS

class MinConflictsScheduler:
    def __init__(self, tasks: List[Task], profile: UserProfile, max_steps: int = 500):
        self.tasks = {t.id: t for t in tasks}
        self.profile = profile
        self.max_steps = max_steps
        
        # Pre-compute all slots occupied by anchor tasks.
        # These are immutable — the solver must never place
        # any non-anchor task into any of these slots.
        self._anchor_blocked: frozenset[int] = frozenset(
            s
            for t in self.tasks.values()
            if t.is_anchor and t.assigned_start is not None
            for s in range(t.assigned_start,
                           t.assigned_start + t.duration_slots)
        )

    def _is_blocked(self, slot: int, dur: int) -> bool:
        blocked = set(self.profile.all_blocked_slots)
        for k in range(dur):
            s = (slot + k) % SLOTS_PER_DAY
            ss, se = self.profile.sleep_start, self.profile.sleep_end
            in_sleep = (s >= ss or s < se) if ss > se else (ss <= s < se)
            if (in_sleep
                    or (slot + k) in blocked
                    or (slot + k) in self._anchor_blocked):
                return True
        return False

    def calculate_conflict_score(self, task_id: str, slot: int) -> int:
        """
        TRD 10.4 Conflict Function C(i, s).
        Returns the numeric conflict score for placing task_i at start_slot s.
        """
        tasks_list = list(self.tasks.values())
        target_task = self.tasks[task_id]
        dur = target_task.duration_slots
        end = slot + dur
        
        score = 0
        
        # 1. Out of bounds (999)
        if slot < 0 or end > WEEK_SLOTS or end > target_task.deadline_slot:
            score += 999
            
        # 2. Overlap with other tasks (1 per overlap)
        for other in tasks_list:
            if other.id == task_id or other.assigned_start is None:
                continue
            
            # Check overlap
            if slot < other.assigned_end and other.assigned_start < end:
                score += 1
                
        # 3. Precedence violations (5 per violation)
        # Check dependencies (tasks that should be before target_task)
        for dep_id in target_task.dependencies:
            dep_task = self.tasks.get(dep_id)
            if dep_task and dep_task.assigned_start is not None:
                if not (dep_task.assigned_end <= slot):
                    score += 5
                    
        # Check dependents (tasks that should be after target_task)
        for other in tasks_list:
            if task_id in other.dependencies and other.assigned_start is not None:
                if not (end <= other.assigned_start):
                    score += 5
                    
        # 4. Sleep, Blocked and Anchor violation (999)
        if self._is_blocked(slot, dur):
            score += 999
            
        return score

    def repair(self) -> List[Task]:
        """
        Pass 4: Min-Conflicts + Tabu Search iterative repair.
        """
        step = 0
        tabu_list = {} # (task_id, slot) -> expiry_step
        
        # Anchor tasks are immutable and never picked for mutation
        tasks_list = list(self.tasks.values())
        mutable_task_ids = [t.id for t in tasks_list if not t.is_anchor]
        
        # Seed unplaced tasks with a random valid slot.
        # Min-Conflicts can only repair tasks that already
        # have a position — None tasks never get placed.
        for tid in mutable_task_ids:
            t = self.tasks[tid]
            if t.assigned_start is None:
                max_start = (
                    min(WEEK_SLOTS, t.deadline_slot)
                    - t.duration_slots
                )
                candidates = [
                    s for s in range(max(0, max_start) + 1)
                    if not self._is_blocked(s, t.duration_slots)
                ]
                if candidates:
                    t.assigned_start = random.choice(candidates)
                else:
                    print(
                        f"[MinConflicts] No valid slot for "
                        f"'{t.title}' — will remain unscheduled"
                    )
        
        while step < self.max_steps:
            # Find all conflicting tasks (score > 0)
            conflicting = []
            for tid in mutable_task_ids:
                t = self.tasks[tid]
                if t.assigned_start is None or self.calculate_conflict_score(tid, t.assigned_start) > 0:
                    conflicting.append(tid)
                    
            if not conflicting:
                # Perfection achieved
                return tasks_list
                
            # Pick a random conflicting task
            target_tid = random.choice(conflicting)
            task = self.tasks[target_tid]
            
            # Find the best slot (argmin_s C(i, s))
            best_slot = task.assigned_start
            current_score = self.calculate_conflict_score(target_tid, task.assigned_start) if task.assigned_start is not None else 9999
            min_score = current_score
            
            # Limit candidate slots by both WEEK_SLOTS and the task's deadline
            max_start = min(WEEK_SLOTS, task.deadline_slot) - task.duration_slots
            candidate_slots = list(range(0, max_start + 1))
            random.shuffle(candidate_slots)
            
            for s in candidate_slots[:100]: # Sample 100 slots
                if tabu_list.get((target_tid, s), 0) > step:
                    continue
                    
                score = self.calculate_conflict_score(target_tid, s)
                if score < min_score:
                    min_score = score
                    best_slot = s
                if min_score == 0:
                    break
                    
            if min_score >= current_score and task.assigned_start is not None:
                tabu_list[(target_tid, task.assigned_start)] = step + 7
                
            task.assigned_start = best_slot
            step += 1
            
        return tasks_list

def repair_schedule(tasks: List[Task], profile: UserProfile, max_steps: int = 500) -> List[Task]:
    scheduler = MinConflictsScheduler(tasks, profile, max_steps)
    return scheduler.repair()
    
