
/* =========================================
   POISE - REAL-TIME VOICE INTERVIEW
========================================= */

// HTML elements
const endButton = document.getElementById("endInterviewButton");
const microphoneButton = document.getElementById("microphoneButton");
const microphoneIcon = document.getElementById("microphoneIcon");

const voiceOrbContainer = document.getElementById("voiceOrbContainer");
const voiceStatus = document.getElementById("voiceStatus");
const voiceStatusDescription = document.getElementById("voiceStatusDescription");

const errorMessage = document.getElementById("interviewError");
const modeLabel = document.getElementById("modeLabel");

const completionSection = document.getElementById("completionSection");
const microphoneHint = document.getElementById("microphoneHint");


// Retrieve interview configuration
const config = JSON.parse(
    sessionStorage.getItem("interviewConfig") || "null"
);


// Interview variables
let sessionId = null;
let websocket = null;

let audioContext = null;
let microphoneStream = null;
let microphoneSource = null;
let microphoneProcessor = null;

let microphoneMuted = false;
let interviewFinished = false;
let completionReceived = false;
let reportGenerationStarted = false;

let audioPlaybackTime = 0;

// Store actual audio sources to stop them on interruption.
const activeAudioSources = new Set();

let audioChunkCount = 0;
let lastMicLogTime = 0;


// Redirect if configuration is missing
if (!config) {
    window.location.href = "configure.html";
}


// Display selected interview mode
if (config) {
    modeLabel.textContent =
        config.mode === "learning"
            ? "LEARNING MODE"
            : "ASSESSMENT MODE";
}


/* =========================================
   MICROPHONE LEVEL METER
========================================= */

let microphoneMeter = null;
let microphoneMeterFill = null;
let microphoneLevelText = null;


function createMicrophoneMeter() {

    const meterContainer = document.createElement("div");

    meterContainer.style.width = "min(280px, 80%)";
    meterContainer.style.margin = "16px auto 0";
    meterContainer.style.textAlign = "center";

    const meterTrack = document.createElement("div");

    meterTrack.style.width = "100%";
    meterTrack.style.height = "7px";
    meterTrack.style.background = "rgba(255,255,255,0.12)";
    meterTrack.style.borderRadius = "20px";
    meterTrack.style.overflow = "hidden";

    microphoneMeterFill = document.createElement("div");

    microphoneMeterFill.style.width = "0%";
    microphoneMeterFill.style.height = "100%";
    microphoneMeterFill.style.background = "#F09A9C";
    microphoneMeterFill.style.borderRadius = "20px";
    microphoneMeterFill.style.transition = "width 80ms linear";

    meterTrack.appendChild(microphoneMeterFill);

    microphoneLevelText = document.createElement("p");

    microphoneLevelText.textContent = "MIC LEVEL: WAITING";

    microphoneLevelText.style.fontSize = "11px";
    microphoneLevelText.style.letterSpacing = "1px";
    microphoneLevelText.style.marginTop = "8px";
    microphoneLevelText.style.opacity = "0.75";

    meterContainer.appendChild(meterTrack);
    meterContainer.appendChild(microphoneLevelText);

    microphoneHint.insertAdjacentElement(
        "afterend",
        meterContainer
    );

    microphoneMeter = meterContainer;
}


function updateMicrophoneMeter(rms, peak) {

    if (!microphoneMeterFill || !microphoneLevelText) {
        return;
    }

    if (microphoneMuted) {
        microphoneMeterFill.style.width = "0%";
        microphoneLevelText.textContent = "MIC LEVEL: MUTED";
        return;
    }

    // Ignore very low-level background noise
    const noiseThreshold = 0.025;
    const adjustedRms = Math.max(0, rms - noiseThreshold);

    // Reduced sensitivity
    const rmsLevel = adjustedRms * 1200;
    const peakLevel = peak * 250;

    const percentage = Math.min(
        100,
        Math.max(
            Math.round(Math.max(rmsLevel, peakLevel)),
            0
        )
    );

    microphoneMeterFill.style.width = `${percentage}%`;

    if (percentage < 5) {
        microphoneLevelText.textContent = "MIC LEVEL: WAITING";
    } else if (percentage < 25) {
        microphoneLevelText.textContent = "MIC LEVEL: QUIET";
    } else {
        microphoneLevelText.textContent = "MIC LEVEL: ACTIVE";
    }
}


/* =========================================
   INTERVIEW STATUS
========================================= */

function updateStatus(title, description, state = "idle") {

    voiceStatus.textContent = title;

    voiceStatusDescription.textContent = description;

    voiceOrbContainer.classList.remove(
        "speaking",
        "listening"
    );

    if (state !== "idle") {
        voiceOrbContainer.classList.add(state);
    }
}


/* =========================================
   CREATE VOICE INTERVIEW SESSION
========================================= */

async function createVoiceSession() {

    const result = await apiRequest(
        "/voice-interview/start",
        config
    );

    sessionId = result.session_id;

    sessionStorage.setItem(
        "interviewSessionId",
        sessionId
    );

    console.log("Voice interview session:", sessionId);

    return sessionId;
}


/* =========================================
   INITIALIZE AUDIO
========================================= */

async function initializeAudio() {

    microphoneStream = await navigator.mediaDevices.getUserMedia({
        audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
        }
    });

    audioContext = new AudioContext();

    await audioContext.resume();

    microphoneSource =
        audioContext.createMediaStreamSource(microphoneStream);

    microphoneProcessor =
        audioContext.createScriptProcessor(
            4096,
            1,
            1
        );

    const silentGain = audioContext.createGain();

    silentGain.gain.value = 0;

    createMicrophoneMeter();

    const audioTrack = microphoneStream.getAudioTracks()[0];

    console.log("========== MICROPHONE INFO ==========");
    console.log("Device:", audioTrack.label);
    console.log("Track settings:", audioTrack.getSettings());
    console.log("AudioContext sample rate:", audioContext.sampleRate);
    console.log("Microphone track enabled:", audioTrack.enabled);
    console.log("=====================================");

    microphoneProcessor.onaudioprocess = function (event) {

        const inputData =
            event.inputBuffer.getChannelData(0);

        let sumSquares = 0;
        let peak = 0;

        for (let i = 0; i < inputData.length; i++) {

            const sample = inputData[i];

            sumSquares += sample * sample;

            peak = Math.max(peak, Math.abs(sample));
        }

        const rms = Math.sqrt(
            sumSquares / inputData.length
        );

        updateMicrophoneMeter(rms, peak);

        const now = Date.now();

        if (now - lastMicLogTime >= 2000) {

            lastMicLogTime = now;

            const db = rms > 0
                ? (20 * Math.log10(rms)).toFixed(1)
                : "-Infinity";

            console.log(
                `[MIC] RMS: ${rms.toFixed(5)} | ` +
                `Peak: ${peak.toFixed(5)} | ` +
                `Level: ${db} dBFS`
            );
        }

        if (
            !websocket ||
            websocket.readyState !== WebSocket.OPEN ||
            microphoneMuted
        ) {
            return;
        }

        const downsampledData = downsampleAudio(
            inputData,
            audioContext.sampleRate,
            16000
        );

        const pcmData = convertToPCM16(downsampledData);

        try {

            websocket.send(pcmData.buffer);

            audioChunkCount++;

            if (audioChunkCount % 25 === 0) {
                console.log(
                    `[AUDIO SENT] ${audioChunkCount} chunks sent to backend.`
                );
            }

        } catch (error) {

            console.error("Microphone transmission error:", error);
        }
    };

    microphoneSource.connect(microphoneProcessor);

    microphoneProcessor.connect(silentGain);

    silentGain.connect(audioContext.destination);

    microphoneButton.disabled = false;

    updateMicrophoneButton();
}


/* =========================================
   RESAMPLE AUDIO TO 16 KHZ
========================================= */

function downsampleAudio(input, inputRate, outputRate) {

    if (inputRate === outputRate) {
        return input;
    }

    const ratio = inputRate / outputRate;

    const outputLength = Math.floor(
        input.length / ratio
    );

    const output = new Float32Array(outputLength);

    for (let i = 0; i < outputLength; i++) {

        const start = Math.floor(i * ratio);

        const end = Math.min(
            Math.floor((i + 1) * ratio),
            input.length
        );

        let sum = 0;

        for (let j = start; j < end; j++) {
            sum += input[j];
        }

        output[i] = sum / Math.max(end - start, 1);
    }

    return output;
}


/* =========================================
   CONVERT FLOAT AUDIO TO 16-BIT PCM
========================================= */

function convertToPCM16(audioData) {

    const pcmData = new Int16Array(audioData.length);

    for (let i = 0; i < audioData.length; i++) {

        const sample = Math.max(
            -1,
            Math.min(1, audioData[i])
        );

        pcmData[i] = sample < 0
            ? sample * 32768
            : sample * 32767;
    }

    return pcmData;
}


/* =========================================
   PLAY GEMINI AUDIO
========================================= */

function playAudioChunk(arrayBuffer) {

    if (
        !audioContext ||
        audioContext.state === "closed" ||
        arrayBuffer.byteLength === 0
    ) {
        return;
    }

    const pcmData = new Int16Array(arrayBuffer);

    const audioBuffer = audioContext.createBuffer(
        1,
        pcmData.length,
        24000
    );

    const channelData = audioBuffer.getChannelData(0);

    for (let i = 0; i < pcmData.length; i++) {
        channelData[i] = pcmData[i] / 32768;
    }

    const audioSource = audioContext.createBufferSource();

    audioSource.buffer = audioBuffer;

    audioSource.connect(audioContext.destination);

    const startTime = Math.max(
        audioContext.currentTime,
        audioPlaybackTime
    );

    // Register source before starting playback.
    activeAudioSources.add(audioSource);

    audioSource.start(startTime);

    audioPlaybackTime = startTime + audioBuffer.duration;

    updateStatus(
        "POISE is speaking...",
        "Listen carefully. Your interviewer is responding.",
        "speaking"
    );

    audioSource.onended = function () {

        activeAudioSources.delete(audioSource);

        if (
            activeAudioSources.size === 0 &&
            !completionReceived &&
            websocket &&
            websocket.readyState === WebSocket.OPEN
        ) {
            updateStatus(
                "Listening to you...",
                "Go ahead. Speak naturally.",
                "listening"
            );
        }
    };
}


/* =========================================
   STOP ASSISTANT AUDIO
========================================= */

function stopAssistantAudio() {

    console.log(
        "Stopping assistant audio sources:",
        activeAudioSources.size
    );

    // Stop all currently playing and scheduled audio.
    activeAudioSources.forEach(source => {

        try {
            source.stop();
        } catch (error) {
            // Source may have already stopped.
        }

    });

    // Remove all old audio sources.
    activeAudioSources.clear();

    // Reset playback timeline.
    if (audioContext && audioContext.state !== "closed") {
        audioPlaybackTime = audioContext.currentTime;
    }

    console.log("Previous assistant audio cleared.");
}


/* =========================================
   MICROPHONE CONTROL
========================================= */

function updateMicrophoneButton() {

    if (microphoneMuted) {

        microphoneIcon.textContent = "🔇";

        microphoneButton.setAttribute(
            "aria-label",
            "Unmute microphone"
        );

        microphoneButton.style.borderColor =
            "var(--coral-pink)";

        microphoneHint.textContent =
            "Microphone is muted.";

    } else {

        microphoneIcon.textContent = "🎙";

        microphoneButton.setAttribute(
            "aria-label",
            "Mute microphone"
        );

        microphoneButton.style.borderColor = "";

        microphoneHint.textContent =
            "Your microphone is active. Speak naturally.";
    }
}


microphoneButton.addEventListener("click", function () {

    if (!microphoneStream) {
        return;
    }

    microphoneMuted = !microphoneMuted;

    microphoneStream.getAudioTracks().forEach(track => {
        track.enabled = !microphoneMuted;
    });

    updateMicrophoneButton();

    if (microphoneMuted) {

        updateStatus(
            "Microphone muted",
            "Unmute when you're ready to answer."
        );

    } else {

        updateStatus(
            "Listening to you...",
            "Go ahead. Speak naturally.",
            "listening"
        );
    }
});


/* =========================================
   CONNECT WEBSOCKET
========================================= */

function connectWebSocket() {

    return new Promise((resolve, reject) => {

        const websocketBase = API_BASE_URL.replace(
            /^http/,
            "ws"
        );

        const websocketURL =
            `${websocketBase}/voice-interview/${sessionId}`;

        websocket = new WebSocket(websocketURL);

        websocket.binaryType = "arraybuffer";

        websocket.onopen = function () {

            console.log("POISE WebSocket connected.");

            resolve();
        };


        websocket.onmessage = function (event) {

            if (event.data instanceof ArrayBuffer) {

                playAudioChunk(event.data);

                return;
            }

            handleWebSocketMessage(event.data);
        };


        websocket.onerror = function (error) {

            console.error("WebSocket error:", error);

            // Ignore errors during intentional interview completion.
            if (completionReceived || interviewFinished) {

                console.log(
                    "Ignoring WebSocket error during interview completion."
                );

                return;
            }

            errorMessage.textContent =
                "Unable to connect to POISE. Please try again.";

            if (websocket.readyState !== WebSocket.OPEN) {
                reject(new Error("Voice connection failed."));
            }
        };


        websocket.onclose = function (event) {

            console.log(
                "POISE WebSocket disconnected.",
                "Code:", event.code,
                "Reason:", event.reason,
                "Clean:", event.wasClean
            );

            // Fallback if completion was received but
            // report generation has not started.
            if (completionReceived && !reportGenerationStarted) {

                generateInterviewReport();

            } else if (!interviewFinished) {

                updateStatus(
                    "Connection ended",
                    "The voice interview connection was closed."
                );
            }
        };

    });
}


/* =========================================
   HANDLE WEBSOCKET EVENTS
========================================= */

function handleWebSocketMessage(message) {

    let data;

    try {
        data = JSON.parse(message);
    } catch (error) {
        console.error("Invalid WebSocket message:", error);
        return;
    }

    switch (data.type) {

        case "connected":

            console.log(data.message);

            updateStatus(
                "POISE is speaking...",
                "Your interviewer is introducing the session.",
                "speaking"
            );

            break;


        case "audio_chunk":

            break;


        case "turn_complete":

            console.log("Gemini turn completed.");

            if (
                activeAudioSources.size === 0 &&
                !completionReceived
            ) {
                updateStatus(
                    "Listening to you...",
                    "Go ahead. Speak naturally.",
                    "listening"
                );
            }

            break;


        case "interview_complete":

            console.log("Interview completed.");

            completionReceived = true;

            interviewFinished = true;

            microphoneButton.disabled = true;

            completionSection.hidden = false;

            updateStatus(
                "Interview completed!",
                "Preparing your performance report."
            );

            stopMicrophone();

            // Generate the report immediately.
            generateInterviewReport();

            break;


        case "interrupted":

            console.log("POISE was interrupted by the candidate.");

            // Immediately stop all old assistant audio.
            stopAssistantAudio();

            // Return control to the candidate.
            updateStatus(
                "Listening to you...",
                "Go ahead. I'm listening.",
                "listening"
            );

            break;


        case "error":

            errorMessage.textContent =
                data.message || "Something went wrong.";

            console.error("Server error:", data.message);

            break;


        default:

            console.log("Unknown WebSocket event:", data.type);

    }
}


/* =========================================
   STOP MICROPHONE
========================================= */

function stopMicrophone() {

    if (microphoneProcessor) {

        microphoneProcessor.disconnect();

        microphoneProcessor.onaudioprocess = null;

        microphoneProcessor = null;
    }

    if (microphoneSource) {

        microphoneSource.disconnect();

        microphoneSource = null;
    }

    if (microphoneStream) {

        microphoneStream.getTracks().forEach(track => {
            track.stop();
        });

        microphoneStream = null;
    }

    microphoneButton.disabled = true;
}


/* =========================================
   GENERATE FINAL REPORT
========================================= */

async function generateInterviewReport() {

    if (!completionReceived || reportGenerationStarted) {
        return;
    }

    // Prevent duplicate report generation requests.
    reportGenerationStarted = true;

    updateStatus(
        "Generating your report...",
        "POISE is evaluating your interview."
    );

    console.log("Starting interview report generation...");

    try {

        const result = await endInterview(sessionId);

        console.log("Report generation response:", result);

        if (!result.report || !result.interview_details) {
            throw new Error(
                "The server returned incomplete report data."
            );
        }

        const reportData = {
            report: result.report,
            interview_details: result.interview_details
        };

        sessionStorage.setItem(
            "interviewReport",
            JSON.stringify(reportData)
        );

        console.log("Report saved. Redirecting to report page...");

        window.location.href = "report.html";

    } catch (error) {

        console.error("Report generation error:", error);

        errorMessage.textContent =
            `Interview completed, but report generation failed: ${error.message}`;

        updateStatus(
            "Interview completed",
            "Your report could not be generated. Please try again."
        );
    }
}


/* =========================================
   END INTERVIEW EARLY
========================================= */

endButton.addEventListener("click", function () {

    if (interviewFinished) {
        return;
    }

    const confirmed = window.confirm(
        "Are you sure you want to end this interview early? A final report will not be available until the interview is completed."
    );

    if (!confirmed) {
        return;
    }

    interviewFinished = true;

    stopAssistantAudio();

    stopMicrophone();

    if (websocket) {
        websocket.close();
    }

    if (audioContext && audioContext.state !== "closed") {
        audioContext.close();
    }

    updateStatus(
        "Interview ended",
        "You ended this session before completing all questions."
    );

    errorMessage.textContent =
        "This session ended early. No final report was generated.";

    endButton.disabled = true;

});


/* =========================================
   START VOICE INTERVIEW
========================================= */

async function initializeInterview() {

    try {

        updateStatus(
            "Preparing your interview...",
            "Creating your POISE voice session."
        );

        endButton.disabled = true;

        await createVoiceSession();

        updateStatus(
            "Requesting microphone access...",
            "Please allow microphone access in your browser."
        );

        await initializeAudio();

        await connectWebSocket();

        endButton.disabled = false;

        updateStatus(
            "Listening to you...",
            "Your microphone is active. POISE will begin shortly.",
            "listening"
        );

        console.log("Voice interview initialized successfully.");

    } catch (error) {

        console.error("Interview initialization error:", error);

        errorMessage.textContent = error.message;

        updateStatus(
            "Unable to start interview",
            "Check your microphone permission and server connection."
        );

        stopMicrophone();

        if (websocket) {
            websocket.close();
        }

        endButton.disabled = false;
    }
}


// Start automatically
initializeInterview();
