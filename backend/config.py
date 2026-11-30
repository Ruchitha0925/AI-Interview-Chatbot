
import os
from pathlib import Path
from dotenv import load_dotenv


# Locate the project's root directory
PROJECT_ROOT = Path(__file__).resolve().parent

# Load environment variables from the .env file in the project root
load_dotenv(PROJECT_ROOT / ".env")


class Config:
    """Application configuration settings."""

    # Gemini API configuration
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

    # Default Gemini model
    GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

    GEMINI_LIVE_MODEL = os.getenv(
    "GEMINI_LIVE_MODEL",
    "gemini-3.8-live"
    )

    # Flask configuration
    DEBUG = os.getenv("FLASK_DEBUG", "False").lower() == "true"
    JSON_SORT_KEYS = False
