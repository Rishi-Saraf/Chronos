import os
from openai import OpenAI
from backend.models.chat import ChatAction

AGENT_D_SYSTEM_PROMPT = """
You are the Chronos AI Chat Specialist. Your role is to interpret user 
requests regarding their schedule and return a structured action.

Intents:
- reschedule_task: Move a specific block. Params: {task_id: str, new_day: str, new_time: str}
- block_time: Keep a period free. Params: {day: str, start: str, end: str}
- add_task: Add something new. Params: {title: str, duration: float, day: Optional[str]}
- remove_task: Remove a block. Params: {task_id: str}
- change_priority: Focus more on a goal. Params: {goal_id: str, priority: float}
- soft_preference: General preference. Params: {text: str}
- new_constraint: Route here if it's a structural rule (e.g. "commute is longer").
- query: Answer questions without changing the schedule.

Rules:
- Keep the 'response' field to 1-3 sentences.
- Be specific about what moved if rescheduling.
"""

def handle_chat_intent(user_message: str, compressed_schedule: list[dict]) -> dict:
    """
    Handles live chat instructions using OpenAI gpt-4o-mini for fast, 
    cost-efficient structured intent parsing.
    """
    client = OpenAI(api_key=os.environ.get("OPENAI_API_KEY"))
    
    try:
        completion = client.beta.chat.completions.parse(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": AGENT_D_SYSTEM_PROMPT},
                {"role": "user", "content": f"Current compressed schedule: {compressed_schedule}\n\nUser message: {user_message}"}
            ],
            response_format=ChatAction,
        )
        
        parsed_action = completion.choices[0].message.parsed
        if parsed_action:
            return parsed_action.model_dump()
            
    except Exception as e:
        print(f"Chat Agent Error: {e}")
        
    return {"intent": "query", "parameters": {}, "response": "I'm sorry, I couldn't understand your request."}

