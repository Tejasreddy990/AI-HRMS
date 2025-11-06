"""Quick test to check if HF API works with GPT-2"""
import os
import requests
from dotenv import load_dotenv

load_dotenv()

hf_token = os.getenv('HUGGING_FACE_TOKEN')
print(f"HF Token exists: {bool(hf_token)}")

if hf_token:
    # Test GPT-2 availability
    url = "https://api-inference.huggingface.co/models/gpt2"
    headers = {"Authorization": f"Bearer {hf_token}"}
    
    print(f"\nTesting: {url}")
    
    payload = {
        "inputs": "Write a job description for a Software Developer",
        "parameters": {
            "max_new_tokens": 200,
            "temperature": 0.7
        }
    }
    
    response = requests.post(url, headers=headers, json=payload)
    print(f"Status Code: {response.status_code}")
    
    if response.status_code == 200:
        result = response.json()
        print(f"\n✅ SUCCESS! GPT-2 is working!")
        print(f"Response: {result}")
    elif response.status_code == 503:
        print(f"\n⏳ Model is loading... (wait 20 seconds and retry)")
    else:
        print(f"\n❌ Error: {response.text}")
else:
    print("❌ No HF token found in .env")
