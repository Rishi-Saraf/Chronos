import os
import anthropic
from dotenv import load_dotenv

load_dotenv()

key = os.environ.get("ANTHROPIC_API_KEY")
print(f"Key identified: '{key[:15]}...{key[-5:]}'" if key else "No key found")

client = anthropic.Anthropic(api_key=key.strip() if key else None)

models = [
    "claude-3-5-sonnet-20241022",
    "claude-3-5-sonnet-20240620",
    "claude-3-haiku-20240307",
    "claude-3-sonnet-20240229"
]

for model in models:
    print(f"Testing model: {model}...")
    try:
        resp = client.messages.create(
            model=model,
            max_tokens=10,
            messages=[{"role": "user", "content": "hi"}]
        )
        print(f"  SUCCESS: {resp.content[0].text}")
        break
    except Exception as e:
        print(f"  FAILED: {e}")
