
"""
Gemini Live API service for real-time voice interviews.
"""

from google import genai
from google.genai import types
from config import Config


class GeminiLiveService:
    """Handles real-time audio conversations with Gemini."""

    def __init__(self):
        if not Config.GEMINI_API_KEY:
            raise ValueError(
                "Gemini API key not found. Please check backend/.env."
            )

        self.client = genai.Client(
            api_key=Config.GEMINI_API_KEY,
            http_options={"api_version": "v1beta"}
        )

        self.model = Config.GEMINI_LIVE_MODEL

    def connect(self, system_instruction):
        """Create a real-time audio conversation session."""

        config = types.LiveConnectConfig(
            response_modalities=[types.Modality.AUDIO],

            system_instruction=system_instruction,

            # Capture internal transcripts for the final interview report.
            input_audio_transcription=types.AudioTranscriptionConfig(),

            output_audio_transcription=types.AudioTranscriptionConfig()
        )

        return self.client.aio.live.connect(
            model=self.model,
            config=config
        )
