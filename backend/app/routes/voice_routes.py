"""
WebSocket routes for real-time voice interviews.
"""

import asyncio
import json
import threading

from flask_sock import Sock
from google.genai import types

from ..services.voice_session_store import voice_interviews
from ..services.gemini_live_service import GeminiLiveService
from ..prompts.interview_prompts import get_voice_interview_prompt


def register_voice_routes(sock: Sock):

    @sock.route("/api/voice-interview/<session_id>")
    def voice_interview_socket(ws, session_id):

        interview = voice_interviews.get(session_id)

        if interview is None:
            ws.send(json.dumps({
                "type": "error",
                "message": "Interview session not found."
            }))
            return

        print(f"Voice interview connected: {session_id}")

        async def start_gemini_session():

            service = GeminiLiveService()

            prompt = get_voice_interview_prompt(
                category=interview["category"],
                mode=interview["mode"],
                topic=interview["topic"],
                difficulty=interview["difficulty"],
                question_count=interview["question_count"]
            )

            loop = asyncio.get_running_loop()
            audio_queue = asyncio.Queue()
            STOP = object()

            candidate_transcript = ""
            assistant_transcript = ""

            browser_audio_chunks = 0
            gemini_turns = 0

            interview["history"] = []
            interview["completed"] = False

            def receive_from_browser():

                nonlocal browser_audio_chunks

                try:
                    while True:

                        message = ws.receive()

                        if message is None:
                            break

                        if isinstance(message, bytes):

                            browser_audio_chunks += 1

                            if browser_audio_chunks == 1:
                                print("First microphone chunk received.")

                            if browser_audio_chunks % 50 == 0:
                                print(
                                    "Microphone chunks:",
                                    browser_audio_chunks
                                )

                            loop.call_soon_threadsafe(
                                audio_queue.put_nowait,
                                message
                            )

                except Exception as error:
                    print("Browser receiver error:", error)

                finally:
                    try:
                        loop.call_soon_threadsafe(
                            audio_queue.put_nowait,
                            STOP
                        )
                    except RuntimeError:
                        pass

            async with service.connect(prompt) as session:

                ws.send(json.dumps({
                    "type": "connected",
                    "message": "POISE connected."
                }))

                receiver_thread = threading.Thread(
                    target=receive_from_browser,
                    daemon=True
                )
                receiver_thread.start()

                # Start the interview.
                await session.send_client_content(
                    turns=types.Content(
                        role="user",
                        parts=[
                            types.Part(
                                text=(
                                    "Begin the interview. "
                                    "Introduce yourself briefly "
                                    "and ask the first question."
                                )
                            )
                        ]
                    ),
                    turn_complete=True
                )

                async def send_audio_to_gemini():

                    while True:

                        audio_bytes = await audio_queue.get()

                        if audio_bytes is STOP:
                            print("Audio sender stopped.")
                            return

                        await session.send_realtime_input(
                            audio=types.Blob(
                                data=audio_bytes,
                                mime_type="audio/pcm;rate=16000"
                            )
                        )

                async def receive_from_gemini():

                    nonlocal candidate_transcript
                    nonlocal assistant_transcript
                    nonlocal gemini_turns

                    while not interview["completed"]:

                        print("Listening for Gemini response...")

                        async for response in session.receive():

                            content = response.server_content

                            if not content:
                                continue

                            # ---------------------------------
                            # HANDLE INTERRUPTION FIRST
                            # ---------------------------------

                            was_interrupted = bool(content.interrupted)

                            if was_interrupted:

                                print(
                                    "Gemini detected interruption. "
                                    "Stopping previous response."
                                )

                                # Discard incomplete assistant response.
                                assistant_transcript = ""

                                # Notify frontend immediately.
                                ws.send(json.dumps({
                                    "type": "interrupted"
                                }))

                            # ---------------------------------
                            # CANDIDATE TRANSCRIPTION
                            # ---------------------------------

                            if content.input_transcription:

                                text = content.input_transcription.text

                                if text:
                                    candidate_transcript += text
                                    print("Candidate speech:", text)

                            # ---------------------------------
                            # ASSISTANT TRANSCRIPTION
                            # ---------------------------------

                            if (
                                content.output_transcription
                                and not was_interrupted
                            ):

                                text = content.output_transcription.text

                                if text:
                                    assistant_transcript += text
                                    print("POISE speech:", text)

                            # ---------------------------------
                            # ASSISTANT AUDIO
                            # ---------------------------------

                            # Never forward audio belonging to an
                            # interrupted response event.
                            if content.model_turn and not was_interrupted:

                                for part in content.model_turn.parts:

                                    if (
                                        part.inline_data
                                        and part.inline_data.data
                                    ):

                                        ws.send(json.dumps({
                                            "type": "audio_chunk",
                                            "mime_type": (
                                                part.inline_data.mime_type
                                            )
                                        }))

                                        ws.send(
                                            part.inline_data.data
                                        )

                            # ---------------------------------
                            # TURN COMPLETION
                            # ---------------------------------

                            if content.turn_complete:

                                gemini_turns += 1

                                print(
                                    "Gemini turn completed:",
                                    gemini_turns
                                )

                                if assistant_transcript.strip():

                                    assistant_text = (
                                        assistant_transcript.strip()
                                    )

                                    interview["history"].append({
                                        "role": "assistant",
                                        "content": assistant_text
                                    })

                                    if (
                                        "your interview is complete."
                                        in assistant_text.lower()
                                    ):

                                        interview["completed"] = True

                                        ws.send(json.dumps({
                                            "type": "interview_complete"
                                        }))

                                    assistant_transcript = ""

                                if candidate_transcript.strip():

                                    interview["history"].append({
                                        "role": "candidate",
                                        "content": (
                                            candidate_transcript.strip()
                                        )
                                    })

                                    candidate_transcript = ""

                                ws.send(json.dumps({
                                    "type": "turn_complete"
                                }))

                                break

                        if interview["completed"]:
                            break

                        print(
                            "Gemini response cycle ended. "
                            "Waiting for the next turn..."
                        )

                sender_task = asyncio.create_task(
                    send_audio_to_gemini()
                )

                receiver_task = asyncio.create_task(
                    receive_from_gemini()
                )

                try:

                    await asyncio.wait(
                        [sender_task, receiver_task],
                        return_when=asyncio.FIRST_COMPLETED
                    )

                finally:

                    sender_task.cancel()
                    receiver_task.cancel()

                    await asyncio.gather(
                        sender_task,
                        receiver_task,
                        return_exceptions=True
                    )

                    receiver_thread.join(timeout=1)

        try:
            asyncio.run(start_gemini_session())

        except Exception as error:

            print("Gemini Live error:", repr(error))

            try:
                ws.send(json.dumps({
                    "type": "error",
                    "message": "Voice interview connection failed."
                }))
            except Exception:
                pass

        print(f"Voice interview disconnected: {session_id}")