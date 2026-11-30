
/* =========================================
   POISE - INTERVIEW PERFORMANCE REPORT
========================================= */

document.addEventListener("DOMContentLoaded", () => {
    loadInterviewReport();
});


/* =========================================
   LOAD REPORT DATA
========================================= */

function loadInterviewReport() {

    const savedReport = sessionStorage.getItem("interviewReport");

    if (!savedReport) {
        showReportError(
            "No interview report was found. Please complete an interview first."
        );
        return;
    }

    try {
        const savedData = JSON.parse(savedReport);
        const report = savedData.report || savedData;

        const interviewDetails =
            savedData.interview_details ||
            savedData.interviewDetails ||
            {};

        if (!report || typeof report !== "object") {
            throw new Error("The interview report has an invalid format.");
        }

        const category = interviewDetails.category || "technical";

        displayInterviewDetails(interviewDetails);
        displayOverallScore(report);
        displayPerformanceSummary(report);
        displayInsights(report);
        displayQuestionAnalysis(report, category);
        displayCommunicationAssessment(report);
        displayRecommendations(report);
        displayFinalVerdict(report);

    } catch (error) {
        console.error("Report loading error:", error);

        showReportError(
            "We couldn't load your interview report. Please try completing the interview again."
        );
    }
}


/* =========================================
   INTERVIEW DETAILS
========================================= */

function displayInterviewDetails(details) {

    const category = details.category || "technical";

    const topic = category === "hr"
        ? "General HR Interview"
        : details.topic || "Interview";

    setText("reportTopic", topic);

    const mode = details.mode || "learning";

    setText(
        "reportMode",
        mode.charAt(0).toUpperCase() + mode.slice(1) + " Mode"
    );

    const count = Array.isArray(
    JSON.parse(sessionStorage.getItem("interviewReport") || "{}")
        .report?.question_evaluations
    )
    ? JSON.parse(sessionStorage.getItem("interviewReport"))
        .report.question_evaluations.length
    : 0;

    setText(
        "reportQuestionCount",
        `${count} ${count === 1 ? "Question" : "Questions"}`
    );
}


/* =========================================
   OVERALL SCORE
========================================= */

function displayOverallScore(report) {

    const scoreElement = document.getElementById("overallScore");
    const ringElement = document.getElementById("scoreRing");
    const verdictElement = document.getElementById("scoreVerdict");

    const score = Number(report.overall_score);

    if (!Number.isFinite(score) || score < 0 || score > 10) {
        throw new Error("Invalid overall score.");
    }

    if (scoreElement) {
        scoreElement.textContent = score.toFixed(1);
    }

    if (ringElement) {

        const percentage = (score / 10) * 100;

        ringElement.style.setProperty("--score-progress", "0%");

        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                ringElement.style.setProperty(
                    "--score-progress",
                    `${percentage}%`
                );
            });
        });

        ringElement.setAttribute(
            "aria-label",
            `Overall score: ${score.toFixed(1)} out of 10`
        );
    }

    if (verdictElement) {

        let verdict;

        if (score >= 9) {
            verdict = "Outstanding performance";
        } else if (score >= 8) {
            verdict = "Excellent work";
        } else if (score >= 7) {
            verdict = "A strong performance";
        } else if (score >= 5) {
            verdict = "Good progress";
        } else if (score >= 3) {
            verdict = "Room for improvement";
        } else {
            verdict = "Keep practising";
        }

        verdictElement.textContent = verdict;
    }
}


/* =========================================
   PERFORMANCE SUMMARY
========================================= */

function displayPerformanceSummary(report) {

    setText(
        "performanceSummary",
        report.performance_summary || "No performance summary available."
    );
}


/* =========================================
   STRENGTHS AND IMPROVEMENTS
========================================= */

function displayInsights(report) {

    renderList(
        "strengthsList",
        report.strengths,
        "No strengths were provided."
    );

    renderList(
        "improvementsList",
        report.improvement_areas,
        "No improvement areas were provided."
    );
}


function renderList(elementId, items, emptyMessage) {

    const container = document.getElementById(elementId);

    if (!container) return;

    container.replaceChildren();

    if (!Array.isArray(items) || items.length === 0) {

        const item = document.createElement("li");
        item.textContent = emptyMessage;
        container.appendChild(item);

        return;
    }

    items.forEach(text => {

        const item = document.createElement("li");

        item.textContent =
            typeof text === "string" ? text : JSON.stringify(text);

        container.appendChild(item);
    });
}


/* =========================================
   QUESTION-BY-QUESTION ANALYSIS
========================================= */

function displayQuestionAnalysis(report, category) {

    const container = document.getElementById("questionAnalysis");

    if (!container) return;

    container.replaceChildren();

    const isHR = category === "hr";

    const questions = report.question_evaluations;

    if (!Array.isArray(questions) || questions.length === 0) {

        const message = document.createElement("p");

        message.className = "question-answer-text";
        message.textContent =
            "No individual question evaluations are available.";

        container.appendChild(message);
        return;
    }

    questions.forEach((question, index) => {

        const card = document.createElement("article");
        card.className = "question-card";

        // Header
        const header = document.createElement("div");
        header.className = "question-card-header";

        const headingContent = document.createElement("div");

        const numberLabel = document.createElement("span");
        numberLabel.className = "question-number-label";
        numberLabel.textContent =
            `QUESTION ${question.question_number || index + 1}`;

        const questionTitle = document.createElement("h3");
        questionTitle.textContent =
            question.question || "Question unavailable";

        headingContent.append(numberLabel, questionTitle);

        // Numerical score
        const score = document.createElement("div");
        score.className = "question-score";

        const scoreValue = document.createElement("strong");
        const numericScore = Number(question.score);

        const validScore =
            Number.isFinite(numericScore) &&
            numericScore >= 0 &&
            numericScore <= 10;

        scoreValue.textContent =
            validScore ? numericScore.toFixed(1) : "--";

        const scoreLabel = document.createElement("span");
        scoreLabel.textContent = "OUT OF 10";

        score.append(scoreValue, scoreLabel);
        header.append(headingContent, score);

        // Visual score indicator
        if (validScore) {

            const scoreMeter = document.createElement("div");
            scoreMeter.className = "question-score-meter";

            const scoreTrack = document.createElement("div");
            scoreTrack.className = "question-score-track";

            const scoreFill = document.createElement("div");
            scoreFill.className = "question-score-fill";

            scoreFill.style.width = "0%";

            scoreFill.setAttribute("role", "progressbar");
            scoreFill.setAttribute("aria-valuemin", "0");
            scoreFill.setAttribute("aria-valuemax", "10");
            scoreFill.setAttribute("aria-valuenow", numericScore);

            scoreTrack.appendChild(scoreFill);
            scoreMeter.appendChild(scoreTrack);

            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    scoreFill.style.width = `${numericScore * 10}%`;
                });
            });

            header.appendChild(scoreMeter);
        }

        // Body
        const body = document.createElement("div");
        body.className = "question-card-body";

        addQuestionText(
            body,
            "YOUR ANSWER",
            question.candidate_answer || "No answer recorded."
        );

        addQuestionText(
            body,
            "EVALUATION",
            question.evaluation || "No evaluation available.",
            "question-feedback"
        );

        // Category-specific labels
        const pointsGrid = document.createElement("div");
        pointsGrid.className = "question-points-grid";

        addPointsCard(
            pointsGrid,
            isHR ? "WHAT WORKED WELL" : "WHAT YOU GOT RIGHT",
            question.what_was_correct
        );

        addPointsCard(
            pointsGrid,
            isHR ? "WHAT COULD BE IMPROVED" : "WHAT WAS MISSING",
            question.what_was_missing
        );

        body.appendChild(pointsGrid);

        // Improved answer
        const improvedAnswer = document.createElement("div");
        improvedAnswer.className = "improved-answer";

        const improvedHeading = document.createElement("h4");

        improvedHeading.textContent = isHR
            ? "A STRONGER RESPONSE"
            : "A STRONGER WAY TO ANSWER";

        const improvedText = document.createElement("p");
        improvedText.textContent =
            question.improved_answer || "No improved answer provided.";

        improvedAnswer.append(improvedHeading, improvedText);

        body.appendChild(improvedAnswer);

        card.append(header, body);
        container.appendChild(card);
    });
}


function addQuestionText(container, label, content, extraClass = "") {

    const labelElement = document.createElement("p");
    labelElement.className = "question-answer-label";
    labelElement.textContent = label;

    const textElement = document.createElement("p");

    textElement.className =
        extraClass
            ? `question-answer-text ${extraClass}`
            : "question-answer-text";

    textElement.textContent = content;

    container.append(labelElement, textElement);
}


function addPointsCard(container, heading, items) {

    const card = document.createElement("div");
    card.className = "question-points";

    const title = document.createElement("h4");
    title.textContent = heading;

    const list = document.createElement("ul");

    if (!Array.isArray(items) || items.length === 0) {

        const item = document.createElement("li");
        item.textContent = "No specific points provided.";
        list.appendChild(item);

    } else {

        items.forEach(point => {

            const item = document.createElement("li");

            item.textContent =
                typeof point === "string" ? point : JSON.stringify(point);

            list.appendChild(item);
        });
    }

    card.append(title, list);
    container.appendChild(card);
}


/* =========================================
   COMMUNICATION ASSESSMENT
========================================= */

function displayCommunicationAssessment(report) {

    const communication = report.communication_assessment || {};

    const score = Number(communication.score);

    const validScore =
        Number.isFinite(score) &&
        score >= 0 &&
        score <= 10;

    setText(
        "communicationScore",
        validScore ? score.toFixed(1) : "--"
    );

    const scoreContainer = document.querySelector(".communication-score");

    if (scoreContainer) {

        const existingMeter =
            scoreContainer.querySelector(".communication-score-meter");

        if (existingMeter) {
            existingMeter.remove();
        }

        if (validScore) {

            const meter = document.createElement("div");
            meter.className = "communication-score-meter";

            const track = document.createElement("div");
            track.className = "communication-score-track";

            const fill = document.createElement("div");
            fill.className = "communication-score-fill";

            fill.style.width = "0%";

            fill.setAttribute("role", "progressbar");
            fill.setAttribute("aria-valuemin", "0");
            fill.setAttribute("aria-valuemax", "10");
            fill.setAttribute("aria-valuenow", score);

            track.appendChild(fill);
            meter.appendChild(track);
            scoreContainer.appendChild(meter);

            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    fill.style.width = `${score * 10}%`;
                });
            });
        }
    }

    setText(
        "communicationClarity",
        communication.clarity || "No clarity assessment available."
    );

    setText(
        "communicationOrganisation",
        communication.organisation || "No organisation assessment available."
    );

    setText(
        "communicationLimitations",
        communication.limitations || "No limitations assessment available."
    );
}


/* =========================================
   RECOMMENDATIONS
========================================= */

function displayRecommendations(report) {

    const container = document.getElementById("recommendationsList");

    if (!container) return;

    container.replaceChildren();

    const recommendations = report.recommendations;

    if (!Array.isArray(recommendations) || recommendations.length === 0) {

        const message = document.createElement("p");
        message.className = "question-answer-text";
        message.textContent = "No recommendations available.";

        container.appendChild(message);
        return;
    }

    recommendations.forEach((recommendation, index) => {

        const card = document.createElement("div");
        card.className = "recommendation-card";

        const number = document.createElement("span");
        number.className = "recommendation-number";
        number.textContent = String(index + 1).padStart(2, "0");

        const text = document.createElement("p");

        text.textContent =
            typeof recommendation === "string"
                ? recommendation
                : JSON.stringify(recommendation);

        card.append(number, text);
        container.appendChild(card);
    });
}


/* =========================================
   FINAL VERDICT
========================================= */

function displayFinalVerdict(report) {

    setText(
        "finalVerdict",
        report.final_verdict || "Keep practising and improving."
    );
}


/* =========================================
   HELPERS
========================================= */

function setText(elementId, value) {

    const element = document.getElementById(elementId);

    if (element) {
        element.textContent = value;
    }
}


/* =========================================
   ERROR HANDLING
========================================= */

function showReportError(message) {

    const container = document.querySelector(".report-container");

    if (!container) return;

    const existingError = container.querySelector(".report-error");

    if (existingError) {
        existingError.textContent = message;
        return;
    }

    const error = document.createElement("div");

    error.className = "report-error";
    error.textContent = message;

    error.style.cssText = `
        margin: 60px auto;
        padding: 30px;
        background: #FFFFFF;
        border-left: 4px solid #F09A9C;
        border-radius: 8px;
        color: #252F40;
        font-size: 14px;
        line-height: 1.8;
    `;

    container.appendChild(error);
}
