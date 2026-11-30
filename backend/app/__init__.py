
from flask import Flask
from flask_cors import CORS
from flask_sock import Sock

from .routes.interview_routes import interview_bp
from .routes.voice_routes import register_voice_routes

def create_app():
    """Create and configure the Flask application."""

    app = Flask(__name__)

    CORS(app)

    # Initialize WebSocket support
    sock = Sock(app)

    # Register interview API endpoints
    app.register_blueprint(interview_bp)

    # Make Sock available to other modules
    app.extensions["sock"] = sock

    # Register voice interview WebSocket routes
    register_voice_routes(sock)

    return app