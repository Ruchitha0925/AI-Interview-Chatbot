
"""
API routes for the AI Interview Preparation Chatbot.
"""

import json
import re

from flask import Blueprint, request, jsonify
from uuid import uuid4

from ..prompts.interview_prompts import (
    get_start_prompt,
    get_answer_prompt,
    get_final_report_prompt
)
from ..services.gemini_service import GeminiService
from ..services.voice_session_store import voice_interviews


interview_bp = Blueprint("interview", __name__)

# Temporary in-memory interview storage
interviews = {}

# Default number of questions for HR interviews
DEFAULT_HR_QUESTION_COUNT = 10


def get_gemini_service():
    """Create a Gemini service instance."""
    return GeminiService()


def get_history_text(session):
    """Convert interview history into readable text."""

    return "\n".join(
        f"{item['role'].upper()}: {item['content']}"
        for item in session["history"]
    )


def get_interview_config(data):
    """Validate and normalize interview configuration."""

    category = data.get("category", "technical")
    mode = data.get("mode", "learning")

    if not isinstance(category, str):
        raise ValueError("Category must be technical or hr.")

    if not isinstance(mode, str):
        raise ValueError("Mode must be learning or assessment.")

    category = category.lower()
    mode = mode.lower()

    if category not in ["technical", "hr"]:
        raise ValueError("Category must be technical or hr.")

    if mode not in ["learning", "assessment"]:
        raise ValueError("Mode must be learning or assessment.")

    # Technical interviews require a topic, difficulty and question count.
    if category == "technical":

        topic = data.get("topic", "")

        if not isinstance(topic, str) or not topic.strip():
            raise ValueError("Please provide an interview topic.")

        topic = topic.strip()

        difficulty = data.get("difficulty", "medium")

        if not isinstance(difficulty, str):
            raise ValueError("Invalid difficulty level.")

        difficulty = difficulty.lower()

        if difficulty not in ["easy", "medium", "hard"]:
            raise ValueError("Difficulty must be easy, medium, or hard.")

        try:
            question_count = int(data.get("question_count", 5))
        except (TypeError, ValueError):
            raise ValueError("Question count must be a number.")

        if question_count < 1 or question_count > 20:
            raise ValueError(
                "Question count must be between 1 and 20."
            )

    # HR interviews use fixed default settings.
    else:
        topic = "General HR Interview"
        difficulty = "medium"
        question_count = DEFAULT_HR_QUESTION_COUNT

    return {
        "category": category,
        "mode": mode,
        "topic": topic,
        "difficulty": difficulty,
        "question_count": question_count
    }


def parse_report_json(response):
    """Extract and parse JSON returned by Gemini."""

    if not isinstance(response, str) or not response.strip():
        raise ValueError("Gemini returned an empty report.")

    cleaned = response.strip()

    cleaned = re.sub(
        r"^```(?:json)?\s*",
        "",
        cleaned,
        flags=re.IGNORECASE
    )

    cleaned = re.sub(r"\s*```$", "", cleaned)

    try:
        return json.loads(cleaned)

    except json.JSONDecodeError:

        start = cleaned.find("{")
        end = cleaned.rfind("}")

        if start == -1 or end == -1 or end <= start:
            raise ValueError("Gemini did not return a valid JSON report.")

        try:
            return json.loads(cleaned[start:end + 1])

        except json.JSONDecodeError:
            raise ValueError("Gemini returned malformed report JSON.")


def validate_report(report):
    """Validate the essential report structure before sending it."""

    if not isinstance(report, dict):
        raise ValueError("The generated report must be a JSON object.")

    required_fields = [
        "overall_score",
        "performance_summary",
        "strengths",
        "improvement_areas",
        "question_evaluations",
        "communication_assessment",
        "recommendations",
        "final_verdict"
    ]

    for field in required_fields:
        if field not in report:
            raise ValueError(
                f"The generated report is missing the '{field}' field."
            )

    score = report["overall_score"]

    if (
        isinstance(score, bool)
        or not isinstance(score, (int, float))
        or not 0 <= score <= 10
    ):
        raise ValueError("The report contains an invalid overall score.")

    text_fields = [
        "performance_summary",
        "final_verdict"
    ]

    for field in text_fields:
        if not isinstance(report[field], str):
            raise ValueError(f"Invalid report field: {field}")

    list_fields = [
        "strengths",
        "improvement_areas",
        "question_evaluations",
        "recommendations"
    ]

    for field in list_fields:
        if not isinstance(report[field], list):
            raise ValueError(f"Invalid report list: {field}")

    for question in report["question_evaluations"]:

        if not isinstance(question, dict):
            raise ValueError("Invalid question evaluation.")

        question_fields = [
            "question_number",
            "question",
            "candidate_answer",
            "score",
            "evaluation",
            "what_was_correct",
            "what_was_missing",
            "improved_answer"
        ]

        for field in question_fields:
            if field not in question:
                raise ValueError(
                    f"Question evaluation is missing '{field}'."
                )

        question_score = question["score"]

        if (
            isinstance(question_score, bool)
            or not isinstance(question_score, (int, float))
            or not 0 <= question_score <= 10
        ):
            raise ValueError("A question contains an invalid score.")

    communication = report["communication_assessment"]

    if not isinstance(communication, dict):
        raise ValueError("Invalid communication assessment.")

    communication_fields = [
        "score",
        "clarity",
        "organisation",
        "limitations"
    ]

    for field in communication_fields:
        if field not in communication:
            raise ValueError(
                f"Communication assessment is missing '{field}'."
            )

    communication_score = communication["score"]

    if (
        isinstance(communication_score, bool)
        or not isinstance(communication_score, (int, float))
        or not 0 <= communication_score <= 10
    ):
        raise ValueError("Invalid communication assessment score.")

    return report


@interview_bp.route("/api/health", methods=["GET"])
def health_check():
    """Check whether the backend is running."""

    return jsonify({
        "status": "success",
        "message": "AI Interview Chatbot backend is running!"
    }), 200


@interview_bp.route("/api/interview/start", methods=["POST"])
def start_interview():
    """Start a new interview session."""

    data = request.get_json(silent=True) or {}

    try:
        config = get_interview_config(data)

        category = config["category"]
        mode = config["mode"]
        topic = config["topic"]
        difficulty = config["difficulty"]
        question_count = config["question_count"]

        prompt = get_start_prompt(
            category,
            mode,
            topic,
            difficulty,
            question_count
        )

        first_question = get_gemini_service().generate_response(prompt)

        session_id = str(uuid4())

        interviews[session_id] = {
            **config,
            "asked_count": 1,
            "current_question": first_question,
            "history": [
                {
                    "role": "assistant",
                    "content": first_question
                }
            ],
            "completed": False
        }

        return jsonify({
            "status": "success",
            "session_id": session_id,
            "category": category,
            "mode": mode,
            "question": first_question,
            "question_number": 1
        }), 200

    except ValueError as error:
        return jsonify({
            "status": "error",
            "message": str(error)
        }), 400

    except Exception as error:
        return jsonify({
            "status": "error",
            "message": str(error)
        }), 500


@interview_bp.route("/api/interview/answer", methods=["POST"])
def submit_answer():
    """Submit an answer and receive structured AI feedback."""

    data = request.get_json(silent=True) or {}

    session_id = data.get("session_id")
    answer = data.get("answer", "")

    if not session_id or session_id not in interviews:
        return jsonify({
            "status": "error",
            "message": "Invalid interview session."
        }), 404

    if not isinstance(answer, str) or not answer.strip():
        return jsonify({
            "status": "error",
            "message": "Please provide an answer."
        }), 400

    session = interviews[session_id]

    if session["completed"]:
        return jsonify({
            "status": "error",
            "message": "This interview has already ended."
        }), 400

    try:
        answer = answer.strip()

        session["history"].append({
            "role": "candidate",
            "content": answer
        })

        history = get_history_text(session)

        is_last_question = (
            session["asked_count"] >= session["question_count"]
        )

        prompt = get_answer_prompt(
            session["category"],
            session["mode"],
            session["current_question"],
            answer,
            history,
            is_last_question
        )

        ai_response = get_gemini_service().generate_response(prompt)

        result = json.loads(ai_response)

        feedback = result.get("feedback", "")
        next_question = result.get("next_question", "")

        if not isinstance(feedback, str) or not feedback.strip():
            raise ValueError("Gemini returned invalid feedback.")

        if not isinstance(next_question, str):
            raise ValueError("Gemini returned an invalid next question.")

        if is_last_question and next_question.strip():
            raise ValueError("Gemini should not generate another question.")

        if not is_last_question and not next_question.strip():
            raise ValueError("Gemini did not generate the next question.")

        history_entry = f"FEEDBACK: {feedback}"

        if next_question.strip():
            history_entry += f"\nNEXT QUESTION: {next_question}"

        session["history"].append({
            "role": "assistant",
            "content": history_entry
        })

        if is_last_question:
            session["completed"] = True
        else:
            session["asked_count"] += 1
            session["current_question"] = next_question.strip()

        return jsonify({
            "status": "success",
            "feedback": feedback,
            "next_question": next_question,
            "interview_complete": session["completed"],
            "question_number": session["asked_count"]
        }), 200

    except Exception as error:
        return jsonify({
            "status": "error",
            "message": str(error)
        }), 500


@interview_bp.route("/api/interview/end", methods=["POST"])
def end_interview():
    """Generate the final structured interview evaluation report."""

    data = request.get_json(silent=True) or {}
    session_id = data.get("session_id")

    if not session_id:
        return jsonify({
            "status": "error",
            "message": "Invalid interview session."
        }), 404

    if session_id in interviews:
        session = interviews[session_id]

    elif session_id in voice_interviews:
        session = voice_interviews[session_id]

    else:
        return jsonify({
            "status": "error",
            "message": "Invalid interview session."
        }), 404

    if not session["completed"]:
        return jsonify({
            "status": "error",
            "message": "Please complete the interview before requesting the report."
        }), 400

    try:
        history = get_history_text(session)

        prompt = get_final_report_prompt(
            session["category"],
            session["mode"],
            history
        )

        gemini_response = get_gemini_service().generate_response(prompt)

        report = parse_report_json(gemini_response)
        report = validate_report(report)

        return jsonify({
            "status": "success",
            "message": "Interview report generated successfully.",
            "report": report,
            "interview_details": {
                "category": session["category"],
                "mode": session["mode"],
                "topic": session["topic"],
                "difficulty": session["difficulty"],
                "question_count": session["question_count"],
                "asked_count": session["asked_count"]
            }
        }), 200

    except Exception as error:
        print("Report generation error:", str(error))

        return jsonify({
            "status": "error",
            "message": str(error)
        }), 500


@interview_bp.route("/api/voice-interview/start", methods=["POST"])
def start_voice_interview():
    """Create a new voice interview session."""

    data = request.get_json(silent=True) or {}

    try:
        config = get_interview_config(data)

        session_id = str(uuid4())

        voice_interviews[session_id] = {
            **config,
            "asked_count": 0,
            "history": [],
            "completed": False
        }

        print("HTTP session storage:", id(voice_interviews))
        print("HTTP stored sessions:", list(voice_interviews.keys()))

        return jsonify({
            "status": "success",
            "session_id": session_id,
            "message": "Voice interview session created."
        }), 200

    except ValueError as error:
        return jsonify({
            "status": "error",
            "message": str(error)
        }), 400

    except Exception as error:
        return jsonify({
            "status": "error",
            "message": str(error)
        }), 500
