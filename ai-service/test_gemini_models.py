"""Test which Gemini models are available"""
import os
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()

api_key = os.getenv('GEMINI_API_KEY')
print(f"API Key exists: {bool(api_key)}")

if api_key:
    genai.configure(api_key=api_key)
    
    print("\n📋 Available Gemini Models:")
    print("=" * 60)
    
    try:
        models = genai.list_models()
        for model in models:
            if 'generateContent' in model.supported_generation_methods:
                print(f"✅ {model.name}")
                print(f"   Display Name: {model.display_name}")
                print(f"   Description: {model.description}")
                print()
    except Exception as e:
        print(f"❌ Error listing models: {e}")
else:
    print("❌ No Gemini API key found")
