
import asyncio

from google.genai import types

from app.services.gemini_live_service import GeminiLiveService
from app.prompts.interview_prompts import get_voice_interview_prompt


async def main():
    service = GeminiLiveService()

    prompt = get_voice_interview_prompt(
        category="technical",
        mode="learning",
        topic="Python",
        difficulty="easy",
        question_count=3
    )

    print("Connecting through GeminiLiveService...")

    async with service.connect(prompt) as session:

        print("Connected successfully!")

        # Send the first message to start the interview.
        await session.send_client_content(
            turns=types.Content(
                role="user",
                parts=[
                    types.Part(
                        text="Begin the interview. Introduce yourself briefly and ask the first question."
                    )
                ]
            ),
            turn_complete=True
        )

        print("Waiting for Gemini's response...")

        async for response in session.receive():
            content = response.server_content

            if content and content.output_transcription:
                print("Interviewer:", content.output_transcription.text)

            if content and content.turn_complete:
                break

    print("Test completed!")


if __name__ == "__main__":
    asyncio.run(main())
