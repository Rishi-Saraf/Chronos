import anthropic
import base64
import os

# Ensures this matches the schema expected by the frontend and solver
AGENT_A_TOOL_SCHEMA = {
    "name": "extract_events",
    "description": "Extract structured repeating events and schedule anchors from the provided image.",
    "input_schema": {
        "type": "object",
        "properties": {
            "events": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "title": {"type": "string"},
                        "day": {
                            "type": "string",
                            "enum": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
                        },
                        "start_time": {"type": "string", "description": "HH:MM 24-hour format"},
                        "end_time": {"type": "string", "description": "HH:MM 24-hour format"},
                        "domain": {
                            "type": "string",
                            "enum": ["Academic", "Professional", "Fitness", "Personal"]
                        },
                        "is_recurring": {"type": "boolean"},
                        "confidence": {"type": "number"}
                    },
                    "required": ["title", "day", "start_time", "end_time", "domain", "is_recurring", "confidence"]
                }
            }
        },
        "required": ["events"]
    }
}

AGENT_A_SYSTEM_PROMPT = """You are an expert OCR schedule parsing assistant. 
Extract all distinct events from the provided image into the requested schema fields. 
Return high confidence (>= 0.85) for perfectly readable items and lower confidence (0.60 - 0.84) for ambiguous items."""

def extract_schedule_from_image(image_path: str, media_type: str = "image/jpeg") -> list[dict]:
    client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))
    with open(image_path, "rb") as f:
        image_data = base64.standard_b64encode(f.read()).decode("utf-8")

    response = client.messages.create(
        model="claude-sonnet-4-6", # Fallback to standard claude-3-5-sonnet if using the actual API outside of Chronos environment config
        max_tokens=2048,
        system=AGENT_A_SYSTEM_PROMPT,
        tools=[AGENT_A_TOOL_SCHEMA],
        tool_choice={"type": "tool", "name": "extract_events"},
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": media_type,
                            "data": image_data,
                        }
                    },
                    {
                        "type": "text",
                        "text": "Extract all events from this schedule image."
                    }
                ]
            }
        ]
    )
    tool_block = next(b for b in response.content if b.type == "tool_use")
    return tool_block.input.get("events", [])
