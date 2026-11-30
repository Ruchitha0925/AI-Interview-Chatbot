
const configureForm = document.getElementById("configureForm");
const formError = document.getElementById("formError");

const categoryInputs = document.querySelectorAll(
    'input[name="category"]'
);

const topicSection = document.getElementById("topicSection");
const difficultySection = document.getElementById("difficultySection");

const topicInput = document.getElementById("topic");
const difficultyInput = document.getElementById("difficulty");

const questionCountInput = document.getElementById("questionCount");
const questionCountSection = questionCountInput.closest(".form-section");

const DEFAULT_HR_QUESTION_COUNT = 10;


// =========================================
// CATEGORY-BASED CONFIGURATION
// =========================================

function updateCategoryFields() {

    const category = document.querySelector(
        'input[name="category"]:checked'
    ).value;

    const isTechnical = category === "technical";

    // Show or hide technical-only fields
    topicSection.hidden = !isTechnical;
    difficultySection.hidden = !isTechnical;

    // Show question count only for technical interviews
    questionCountSection.hidden = !isTechnical;

    // Enable or disable technical-only fields
    topicInput.required = isTechnical;
    topicInput.disabled = !isTechnical;
    difficultyInput.disabled = !isTechnical;

    // HR always uses the default question count
    questionCountInput.disabled = !isTechnical;

    formError.textContent = "";
}


// Listen for category changes
categoryInputs.forEach(input => {
    input.addEventListener("change", updateCategoryFields);
});


// Set the correct initial visibility
updateCategoryFields();


// =========================================
// FORM SUBMISSION
// =========================================

configureForm.addEventListener("submit", function (event) {

    event.preventDefault();

    formError.textContent = "";

    const category = document.querySelector(
        'input[name="category"]:checked'
    ).value;

    const mode = document.querySelector(
        'input[name="mode"]:checked'
    ).value;

    // HR uses 10 questions automatically.
    // Technical interviews use the user's selection.
    const questionCount = category === "hr"
        ? DEFAULT_HR_QUESTION_COUNT
        : Number(questionCountInput.value);

    // Read technical settings only for technical interviews
    const topic = category === "technical"
        ? topicInput.value.trim()
        : "";

    const difficulty = category === "technical"
        ? difficultyInput.value
        : "medium";


    // Validate topic only for technical interviews
    if (category === "technical" && !topic) {
        formError.textContent = "Please enter an interview topic.";
        return;
    }


    // Validate question count only for technical interviews
    if (
        category === "technical" &&
        (
            !Number.isInteger(questionCount) ||
            questionCount < 1 ||
            questionCount > 20
        )
    ) {
        formError.textContent =
            "Choose a question count between 1 and 20.";
        return;
    }


    // Collect interview configuration
    const interviewConfig = {
        category: category,
        mode: mode,
        topic: topic,
        difficulty: difficulty,
        question_count: questionCount
    };


    // Store configuration for the next page
    sessionStorage.setItem(
        "interviewConfig",
        JSON.stringify(interviewConfig)
    );


    // Move to the interview page
    window.location.href = "interview.html";

});
