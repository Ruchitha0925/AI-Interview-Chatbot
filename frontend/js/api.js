
const API_BASE_URL = "http://127.0.0.1:5000/api";


async function apiRequest(endpoint, data) {

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
    });

    let result;

    try {
        result = await response.json();
    } catch {
        throw new Error("The server returned an invalid response.");
    }

    if (!response.ok) {
        throw new Error(
            result.error || result.message || "Something went wrong."
        );
    }

    return result;
}


async function startInterview(config) {
    return await apiRequest("/interview/start", config);
}


async function submitInterviewAnswer(sessionId, answer) {
    return await apiRequest("/interview/answer", {
        session_id: sessionId,
        answer: answer
    });
}


async function endInterview(sessionId) {
    return await apiRequest("/interview/end", {
        session_id: sessionId
    });
}
