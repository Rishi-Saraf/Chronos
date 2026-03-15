import os
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()

key = os.environ.get("OPENAI_API_KEY")
print(f"Key identified: '{key[:15]}...{key[-5:]}'" if key else "No key found")

client = OpenAI(api_key=key.strip() if key else None)

try:
    completion = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": "hi"}],
        max_tokens=10
    )
    print(f"  SUCCESS: {completion.choices[0].message.content}")
except Exception as e:
    print(f"  FAILED: {e}")
