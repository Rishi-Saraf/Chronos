import anthropic
import os
from backend.models.nlc import NLCParseResult

AGENT_C_TOOL_SCHEMA = {
    "name": "parse_constraint",
    "description": "Parse a natural language scheduling constraint.",
    "input_schema": NLCParseResult.model_json_schema()
}

AGENT_C_SYSTEM_PROMPT = """
You are a scheduling constraint parser. Given a natural language 
constraint, extract its structured meaning for a weekly calendar.

Rules:
- "hard_block": removes time entirely (travel, commute, fixed appointments)
- "soft_preference": reduces desirability of slots (prefer not to, try to avoid)
- "energy_note": affects energy level, not slot availability
- "recurring_cost": time cost paired with another event

For "paired_with": if the constraint references another activity 
("before college", "after gym"), extract that activity name exactly.
If no pairing, return null.

For "interpretation": write a single plain-English sentence explaining 
exactly what will be blocked or penalized. This is shown to the user 
for confirmation. Be specific about days and times.
"""

def parse_natural_language_constraint(raw_text: str) -> dict:
    """Parses free-text constraints into structured NLC forms using OpenAI gpt-4o."""
    from openai import OpenAI
    client = OpenAI(api_key=os.environ.get("OPENAI_API_KEY"))
    
    try:
        completion = client.beta.chat.completions.parse(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": AGENT_C_SYSTEM_PROMPT},
                {"role": "user", "content": f"Constraint to parse: '{raw_text}'"}
            ],
            response_format=NLCParseResult,
        )
        
        parsed = completion.choices[0].message.parsed
        if parsed:
            return parsed.model_dump()
            
    except Exception as e:
        print(f"Agent C OpenAI Error: {e}")
        
    return {}
