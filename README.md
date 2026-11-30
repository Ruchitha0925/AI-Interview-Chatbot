
# POISE — AI-Powered Voice Interview Preparation

POISE is an AI-powered interview preparation platform that helps users practise technical and HR interviews through real-time voice conversations.

Instead of simply displaying interview questions, POISE simulates an interview experience where users can respond verbally, interact with an AI interviewer, and receive feedback on their performance.

## Features

- **Real-Time Voice Interviews:** Practise interviews through live voice conversations.
- **Technical Interviews:** Prepare for interviews in selected technical subjects and topics.
- **HR Interviews:** Practise behavioural and HR interview questions.
- **Customizable Sessions:** Configure interview mode, topic, difficulty, and question count.
- **AI-Powered Interaction:** Uses Google's Gemini models to generate interview questions and conduct conversations.
- **Performance Reports:** Review feedback and evaluate your interview performance.

## Tech Stack

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Python, Flask |
| AI Integration | Google Gemini API |
| Real-Time Communication | WebSockets |
| Voice Interview | Gemini Live API |

## Project Structure

```text
AI-ChatBot/
├── backend/
│   ├── app/
│   │   ├── prompts/
│   │   ├── routes/
│   │   └── services/
│   ├── config.py
│   ├── requirements.txt
│   └── run.py
├── frontend/
│   ├── assets/
│   ├── css/
│   ├── images/
│   ├── js/
│   ├── pages/
│   └── index.html
├── .env.example
├── .gitignore
└── README.md
```

## Getting Started

### 1. Clone the repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd AI-ChatBot
```

### 2. Create a virtual environment

```bash
python -m venv .venv
```

Activate it on Windows:

```powershell
.venv\Scripts\activate
```

### 3. Install dependencies

```bash
pip install -r backend/requirements.txt
```

### 4. Configure environment variables

Create a `.env` file inside the `backend` directory.

Add the following:

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_LIVE_MODEL=gemini-3.8-live
```

Replace the placeholder with your own Gemini API key.

**Important:** Never upload your actual API key or `.env` file to GitHub.

### 5. Run the application

From the project root:

```bash
python backend/run.py
```

Open the local application using the URL provided by the Flask server.

## Future Improvements

- Improve the user interface and overall visual experience.
- Enhance interview feedback and performance analysis.
- Add more interview categories and customization options.
- Improve deployment and accessibility.

## About

POISE is a project developed to make interview preparation more interactive through real-time AI-powered voice conversations.
