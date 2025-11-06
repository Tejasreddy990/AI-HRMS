# AI-HRMS: AI-Powered HR Management System

A comprehensive HR Management System with AI-powered interview, face recognition, and performance management features.

## Project Structure

- `frontend/` - React/Vite frontend application
- `backend/` - Node.js/Express backend server
- `ai-service/` - Python Flask AI service for interviews and face recognition

## Setup Instructions

### Prerequisites

1. Node.js (v16+)
2. Python (v3.8+)
3. PostgreSQL database
4. Git

### Initial Setup

1. Clone the repository:
```bash
git clone https://github.com/Tejasreddy990/AI-HRMS.git
cd AI-HRMS
```

### Backend Setup

1. Navigate to backend directory:
```bash
cd backend
npm install
```

2. Create `.env` file in `backend/` with these variables:
```plaintext
# Server Configuration
PORT=5000
NODE_ENV=development

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=your_database_name
DB_USER=your_database_user
DB_PASSWORD=your_database_password

# JWT Configuration
JWT_SECRET=generate_a_secure_random_string
JWT_EXPIRES_IN=24h

# Email Configuration (if using Gmail)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_email_app_password

# Google OAuth (if using)
GOOGLE_CLIENT_ID=your_google_oauth_client_id
GOOGLE_CLIENT_SECRET=your_google_oauth_client_secret
GOOGLE_CALLBACK_URL=http://localhost:5000/auth/google/callback
```

3. Initialize database:
```bash
node create_tables.js
```

### AI Service Setup

1. Navigate to ai-service directory:
```bash
cd ai-service
pip install -r requirements.txt
```

2. Create `.env` file in `ai-service/` with these variables:
```plaintext
# Server Configuration
PORT=5001
FLASK_ENV=development

# LLM API Keys (Choose at least one)
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=llama-3.1-70b-versatile

GEMINI_API_KEY=your_gemini_api_key

HUGGING_FACE_TOKEN=your_huggingface_token
HUGGINGFACE_API_KEY=your_huggingface_token

# Local LLM Configuration
USE_OLLAMA=true
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=llama2:7b-chat

# Model Parameters
MAX_TOKENS=2048
TEMPERATURE=0.7
TOP_P=0.95

# Backend Integration
BACKEND_URL=http://localhost:5000
API_SECRET=generate_a_secure_random_string

# Vector Store
CHROMA_DB_PATH=./data/chroma_db
```

### Frontend Setup

1. Navigate to frontend directory:
```bash
cd frontend
npm install
```

2. Create `.env` file in `frontend/` with these variables:
```plaintext
VITE_API_URL=http://localhost:5000
VITE_AI_SERVICE_URL=http://localhost:5001
```

## Running the Application

1. Start the backend server:
```bash
cd backend
npm start
```

2. Start the AI service:
```bash
cd ai-service
python app.py
```

3. Start the frontend development server:
```bash
cd frontend
npm run dev
```

## Environment Variables Guide

### Getting the Required API Keys

1. **Groq API Key**
   - Sign up at https://console.groq.com
   - Create a new API key from the dashboard

2. **Google Gemini API Key**
   - Visit https://makersuite.google.com/app/apikey
   - Create a new API key

3. **Hugging Face Token**
   - Create account at https://huggingface.co
   - Generate token at https://huggingface.co/settings/tokens

4. **Google OAuth Credentials** (Optional)
   - Visit Google Cloud Console
   - Create OAuth 2.0 credentials
   - Configure authorized redirect URIs

5. **Email Configuration**
   - For Gmail: Enable 2FA and generate an App Password
   - Use the App Password in SMTP_PASS

## Security Notes

1. Never commit `.env` files to version control
2. Use strong, unique passwords for all credentials
3. Regularly rotate API keys and secrets
4. Keep all dependencies updated
5. Configure proper CORS settings in production

## Additional Configuration

### Database Setup

1. Install PostgreSQL
2. Create a new database
3. Update DB_* variables in backend/.env
4. Run migrations

### Face Recognition Setup

1. Install required system libraries
2. Configure webcam permissions
3. Test face recognition endpoints

For production deployment instructions and advanced configuration options, please refer to the documentation in each service's directory.