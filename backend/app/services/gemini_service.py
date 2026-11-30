
"""
Gemini API service for the AI Interview Preparation Chatbot.
"""

from google import genai
from config import Config


class GeminiService:
    """Handles communication with Google's Gemini API."""

    def __init__(self):
        if not Config.GEMINI_API_KEY:
            raise ValueError(
                "Gemini API key not found. Please add GEMINI_API_KEY to your .env file."
            )

        self.client = genai.Client(
            api_key=Config.GEMINI_API_KEY
        )

        self.model = Config.GEMINI_MODEL

    def generate_response(self, prompt):
        """Send a prompt to Gemini and return its response."""

        try:
            response = self.client.models.generate_content(
                model=self.model,
                contents=prompt
            )

            if not response.text:
                raise RuntimeError("Gemini returned an empty response.")

            return response.text.strip()

        except Exception as error:
            print(f"Gemini API Error: {error}")
            raise RuntimeError(
                "Unable to generate a response from Gemini. Please try again."
            ) from error
