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
│
├── backend/
│   ├── app/
│   │   ├── prompts/
│   │   ├── routes/
│   │   └── services/
│   ├── config.py
│   ├── requirements.txt
│   └── run.py
│
├── frontend/
│   ├── assets/
│   ├── css/
│   ├── images/
│   ├── js/
│   ├── pages
