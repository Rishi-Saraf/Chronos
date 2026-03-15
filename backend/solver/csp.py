from collections import deque
from typing import List, Dict, Set
from backend.models.task import Task
from backend.models.profile import UserProfile
from backend.utils import SLOTS_PER_DAY, WEEK_SLOTS

class CSPScheduler:
    def __init__(self, tasks: List[Task], profile: UserProfile):
        self.tasks = {t.id: t for t in tasks}
        self.profile = profile
        self.domains: Dict[str, Set[int]] = {}
        
        # Pre-compute all slots occupied by anchor tasks.
        # These are immutable — the solver must never place
        # any non-anchor task into any of these slots.
        self._anchor_blocked: frozenset[int] = frozenset(
            s
            for t in self.tasks.values()
            if t.is_anchor and t.assigned_start is not None
            for s in range(t.assigned_start, t.assigned_start + t.duration_slots)
        )
        
        self._init_domains()

    def _is_blocked(self, slot: int) -> bool:
        s = slot % SLOTS_PER_DAY
        ss, se = self.profile.sleep_start, self.profile.sleep_end
        in_sleep = (s >= ss or s < se) if ss > se else (ss <= s < se)
        
        # Check all blocked slots (structured + NLC) AND anchor slots
        return (
            in_sleep 
            or slot in self.profile.all_blocked_slots
            or slot in self._anchor_blocked
        )

    def _init_domains(self):
        for tid, task in self.tasks.items():
            if task.is_anchor:
                self.domains[tid] = {task.assigned_start}
            else:
                valid = set()
                # A task can start up to its deadline minus duration
                max_start = min(WEEK_SLOTS, task.deadline_slot) - task.duration_slots
                for s in range(max_start + 1):
                    # Check if the entire task duration fits in unblocked slots (C3, C4, C5)
                    if not any(self._is_blocked(s + k) for k in range(task.duration_slots)):
                        valid.add(s)
                self.domains[tid] = valid

    def _revise(self, xi_id: str, xj_id: str) -> bool:
        """
        Revises the domain of Xi based on constraints with Xj.
        Satisfies C1 (No overlap) and C2 (Precedence).
        """
        ti, tj = self.tasks[xi_id], self.tasks[xj_id]
        to_remove = set()
        for si in self.domains[xi_id]:
            has_support = False
            for sj in self.domains[xj_id]:
                # C1: No overlap
                overlap = si < sj + tj.duration_slots and sj < si + ti.duration_slots
                # C2: Precedence
                prec_ij = xj_id in ti.dependencies and not (sj + tj.duration_slots <= si)
                prec_ji = xi_id in tj.dependencies and not (si + ti.duration_slots <= sj)
                
                if not overlap and not prec_ij and not prec_ji:
                    has_support = True
                    break
            if not has_support:
                to_remove.add(si)
        
        if to_remove:
            self.domains[xi_id] -= to_remove
            return True
        return False

    def ac3(self) -> bool:
        """
        Runs the AC-3 arc consistency algorithm.
        Returns True if domains are consistent, False if any domain collapsed to empty.
        """
        ids = list(self.tasks.keys())
        # Arcs are pairs of tasks that have a potential constraint (binary constraints).
        # In this CSP, every task potentially constraints every other (No Overlap).
        queue = deque((a, b) for i, a in enumerate(ids) for b in ids[i+1:])
        queue.extend((b, a) for i, a in enumerate(ids) for b in ids[i+1:])
        
        while queue:
            xi_id, xj_id = queue.popleft()
            if self._revise(xi_id, xj_id):
                if not self.domains[xi_id]:
                    return False
                # Add arcs back to the queue (Xi's neighbors)
                for xk_id in ids:
                    # The standard AC-3 algorithm re-queues (Xk, Xi) for all Xk != Xi.
                    # This ensures that if Xi's domain changed, any variable Xk that
                    # depends on Xi is re-checked.
                    if xk_id != xi_id:
                        queue.append((xk_id, xi_id))
        return True

    def get_mrv_ordered_tasks(self) -> List[str]:
        """
        Returns task IDs ordered by Minimum Remaining Values (MRV).
        Used by the DP pass to decide ordering.
        """
        # Sort by domain size, tie-break by degree (how many tasks it constrains)
        # Degree is simplified here since every task constrains every other via C1.
        items = list(self.domains.items())
        items.sort(key=lambda x: len(x[1]))
        return [item[0] for item in items]

def enforce_arc_consistency(tasks: List[Task], profile: UserProfile) -> Dict[str, Set[int]]:
    scheduler = CSPScheduler(tasks, profile)
    if scheduler.ac3():
        return scheduler.domains
    else:
        # If failure, return empty domains for affected tasks or handle accordingly
        return scheduler.domains
