import os
from openai import OpenAI
from backend.models.nlc import NLCParseResult

client = OpenAI(api_key=os.environ.get("OPENAI_API_KEY"))

SYSTEM_PROMPT = """
You are a scheduling constraint parser. Given a natural
language constraint, extract its structured meaning for
a weekly calendar.

Rules:
- "hard_block": removes time entirely (travel, commute,
  fixed appointments)
- "soft_preference": reduces desirability of slots
  (prefer not to, try to avoid)
- "energy_note": affects energy level, not availability
- "recurring_cost": time cost paired with another event

For "paired_with": if the constraint references another
activity ("before college", "after gym"), extract that
activity name exactly. If no pairing, return null.

For "interpretation": write one plain-English sentence
explaining exactly what will be blocked or penalized.
Be specific about days and times.
"""

def parse_natural_language_constraint(
    raw_text     : str,
    anchor_tasks : list[dict] | None = None,
) -> dict:
    """
    Returns a dict with added 'status' field:
      "auto_apply"         -> confidence >= 0.85
      "needs_confirmation" -> confidence >= 0.60
      "rejected"           -> confidence < 0.60
    """
    anchor_context = ""
    if anchor_tasks:
        lines = [
            f"  - {a['title']}: {a['day']} "
            f"{a['start_time']}-{a['end_time']}"
            for a in anchor_tasks
        ]
        anchor_context = (
            "\n\nKnown anchor events:\n"
            + "\n".join(lines)
            + "\nUse these exact times to resolve relative "
              "constraints like 'before college'."
        )

    try:
        completion = client.beta.chat.completions.parse(
            model           = "gpt-4o-mini",
            messages        = [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user",
                 "content": f"Constraint: '{raw_text}'"
                            + anchor_context},
            ],
            response_format = NLCParseResult,
        )
        parsed = completion.choices[0].message.parsed
        if parsed is None:
            return {"status": "rejected",
                    "rejection_reason": "No output from model"}

        result     = parsed.model_dump()
        confidence = result.get("confidence", 0.0)

        if confidence >= 0.85:
            result["status"] = "auto_apply"
        elif confidence >= 0.60:
            result["status"] = "needs_confirmation"
        else:
            result["status"] = "rejected"
            result["rejection_reason"] = (
                f"Confidence too low ({confidence:.2f}). "
                f"Ask the user to rephrase."
            )
        return result

    except Exception as e:
        print(f"[Agent C] Error: {e}")
        return {"status": "rejected", "rejection_reason": str(e)}
