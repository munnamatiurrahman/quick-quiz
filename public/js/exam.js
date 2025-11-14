// Exam state management
let examState = {
    questions: [],
    currentQuestionIndex: 0,
    userAnswers: [],
    markedQuestions: [],
    skippedQuestions: [],
    timeLeft: 0,
    timerInterval: null,
    examConfig: null,
    startTime: null,
    endTime: null
};

// Initialize exam
async function initializeExam() {
    // Check authentication
    if (!auth.currentUser) {
        window.location.href = 'login.html';
        return;
    }

    // Get exam configuration from localStorage
    const savedConfig = localStorage.getItem('examConfig');
    if (!savedConfig) {
        window.location.href = 'index.html';
        return;
    }

    examState.examConfig = JSON.parse(savedConfig);
    examState.startTime = new Date();

    try {
        await loadQuestions();
        setupExam();
        startTimer();
        updateQuestionPalette();
        checkSubmitButton();
    } catch (error) {
        console.error('Error initializing exam:', error);
        alert('পরীক্ষা লোড করতে সমস্যা হয়েছে। দয়া করে আবার চেষ্টা করুন।');
        window.location.href = 'index.html';
    }
}

// Load questions from Firestore based on exam type
async function loadQuestions() {
    showLoading('প্রশ্ন লোড হচ্ছে...');

    let questionsQuery = db.collection('questions');
    const examType = examState.examConfig.type;

    try {
        switch (examType) {
            case 'full':
                // Load 20 questions from each subject (random)
                const banglaQuestions = await getRandomQuestions('bangla', 20);
                const englishQuestions = await getRandomQuestions('english', 20);
                const gkQuestions = await getRandomQuestions('gk', 20);
                
                examState.questions = [
                    ...banglaQuestions,
                    ...englishQuestions,
                    ...gkQuestions
                ].sort(() => Math.random() - 0.5); // Shuffle questions
                break;

            case 'subject':
                const subject = examState.examConfig.subject;
                examState.questions = await getRandomQuestions(subject, 50);
                break;

            case 'chapter':
                const chapterSubject = examState.examConfig.subject;
                const chapter = examState.examConfig.chapter;
                
                const snapshot = await db.collection('questions')
                    .where('subject', '==', chapterSubject)
                    .where('chapter', '==', chapter)
                    .get();

                examState.questions = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                })).sort(() => Math.random() - 0.5).slice(0, 30);
                break;

            default:
                throw new Error('অবৈধ পরীক্ষার ধরন');
        }

        // Initialize user answers array
        examState.userAnswers = new Array(examState.questions.length).fill(null);
        examState.markedQuestions = new Array(examState.questions.length).fill(false);
        examState.skippedQuestions = new Array(examState.questions.length).fill(false);

        // Calculate total time (36 seconds per question)
        examState.timeLeft = examState.questions.length * 36;

    } catch (error) {
        console.error('Error loading questions:', error);
        throw error;
    } finally {
        hideLoading();
    }
}

// Helper function to get random questions
async function getRandomQuestions(subject, limit) {
    const snapshot = await db.collection('questions')
        .where('subject', '==', subject)
        .get();

    const allQuestions = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
    }));

    // Simple random selection (for better randomness, consider adding a random field to questions)
    return allQuestions
        .sort(() => Math.random() - 0.5)
        .slice(0, limit);
}

// Setup exam UI
function setupExam() {
    // Update exam info
    document.getElementById('examType').textContent = getExamTypeText(examState.examConfig.type);
    document.getElementById('totalQuestions').textContent = examState.questions.length;
    document.getElementById('currentQuestion').textContent = `1/${examState.questions.length}`;

    // Load first question
    displayQuestion(0);
}

// Display question
function displayQuestion(index) {
    if (index < 0 || index >= examState.questions.length) return;

    examState.currentQuestionIndex = index;
    const question = examState.questions[index];

    // Update question number and meta
    document.getElementById('questionNumber').textContent = `প্রশ্ন ${index + 1}`;
    document.getElementById('questionSubject').textContent = getSubjectText(question.subject);
    document.getElementById('questionChapter').textContent = question.chapter;

    // Update question text
    document.getElementById('questionText').textContent = question.q;

    // Update options
    const optionsContainer = document.getElementById('optionsContainer');
    optionsContainer.innerHTML = '';

    question.opts.forEach((option, optionIndex) => {
        const optionElement = document.createElement('div');
        optionElement.className = `option-item ${examState.userAnswers[index] === optionIndex ? 'selected' : ''}`;
        optionElement.onclick = () => selectOption(optionIndex);

        optionElement.innerHTML = `
            <div class="option-index">${String.fromCharCode(65 + optionIndex)}</div>
            <div class="option-text">${option}</div>
        `;

        optionsContainer.appendChild(optionElement);
    });

    // Update navigation buttons
    document.getElementById('prevBtn').disabled = index === 0;
    document.getElementById('nextBtn').style.display = index === examState.questions.length - 1 ? 'none' : 'block';
    document.getElementById('submitBtn').style.display = index === examState.questions.length - 1 ? 'block' : 'none';

    // Update progress
    updateProgress();

    // Update question palette
    updateQuestionPalette();

    // Check if question is marked
    updateMarkButton();
}

// Select option
function selectOption(optionIndex) {
    const currentIndex = examState.currentQuestionIndex;
    examState.userAnswers[currentIndex] = optionIndex;
    
    // Update UI
    const options = document.querySelectorAll('.option-item');
    options.forEach((option, index) => {
        option.classList.toggle('selected', index === optionIndex);
    });

    // Update question palette
    updateQuestionPalette();

    // Check submit button
    checkSubmitButton();
}

// Skip question
function skipQuestion() {
    const currentIndex = examState.currentQuestionIndex;
    examState.skippedQuestions[currentIndex] = true;
    examState.userAnswers[currentIndex] = null;
    
    nextQuestion();
}

// Mark question for review
function markForReview() {
    const currentIndex = examState.currentQuestionIndex;
    examState.markedQuestions[currentIndex] = !examState.markedQuestions[currentIndex];
    
    updateMarkButton();
    updateQuestionPalette();
}

// Update mark button state
function updateMarkButton() {
    const currentIndex = examState.currentQuestionIndex;
    const isMarked = examState.markedQuestions[currentIndex];
    
    const markBtn = document.getElementById('markBtn');
    markBtn.textContent = isMarked ? '✅ রিভিউ মার্কড' : '📌 রিভিউ মার্ক করুন';
    markBtn.classList.toggle('marked', isMarked);
}

// Navigation functions
function nextQuestion() {
    if (examState.currentQuestionIndex < examState.questions.length - 1) {
        displayQuestion(examState.currentQuestionIndex + 1);
    }
}

function previousQuestion() {
    if (examState.currentQuestionIndex > 0) {
        displayQuestion(examState.currentQuestionIndex - 1);
    }
}

function goToQuestion(index) {
    displayQuestion(index);
}

// Timer functions
function startTimer() {
    updateTimerDisplay();
    
    examState.timerInterval = setInterval(() => {
        examState.timeLeft--;
        updateTimerDisplay();
        
        if (examState.timeLeft <= 0) {
            clearInterval(examState.timerInterval);
            autoSubmitExam();
        }
    }, 1000);
}

function updateTimerDisplay() {
    const minutes = Math.floor(examState.timeLeft / 60);
    const seconds = examState.timeLeft % 60;
    
    const timerElement = document.getElementById('timer');
    timerElement.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    
    // Add warning class when time is running out
    if (examState.timeLeft <= 300) { // 5 minutes
        timerElement.classList.add('timer-critical');
    }
}

// Progress functions
function updateProgress() {
    const progress = ((examState.currentQuestionIndex + 1) / examState.questions.length) * 100;
    const progressFill = document.getElementById('progressFill');
    const progressPercentage = document.getElementById('progressPercentage');
    
    progressFill.style.width = `${progress}%`;
    progressPercentage.textContent = `${Math.round(progress)}%`;
    
    document.getElementById('currentQuestion').textContent = 
        `${examState.currentQuestionIndex + 1}/${examState.questions.length}`;
}

// Question palette functions
function updateQuestionPalette() {
    const palette = document.getElementById('questionPalette');
    palette.innerHTML = '';
    
    examState.questions.forEach((_, index) => {
        const paletteItem = document.createElement('div');
        let className = 'palette-item';
        
        if (index === examState.currentQuestionIndex) {
            className += ' current';
        } else if (examState.markedQuestions[index]) {
            className += ' marked';
        } else if (examState.skippedQuestions[index]) {
            className += ' skipped';
        } else if (examState.userAnswers[index] !== null) {
            className += ' answered';
        }
        
        paletteItem.className = className;
        paletteItem.textContent = index + 1;
        paletteItem.onclick = () => goToQuestion(index);
        
        palette.appendChild(paletteItem);
    });
}

// Submit exam functions
function checkSubmitButton() {
    const answeredCount = examState.userAnswers.filter(answer => answer !== null).length;
    const totalQuestions = examState.questions.length;
    
    if (answeredCount === totalQuestions) {
        document.getElementById('submitWarning').style.display = 'none';
    } else {
        document.getElementById('submitWarning').style.display = 'block';
        document.getElementById('unansweredCount').textContent = totalQuestions - answeredCount;
    }
}

function submitExam() {
    const answeredCount = examState.userAnswers.filter(answer => answer !== null).length;
    const totalQuestions = examState.questions.length;
    
    // Update confirmation modal
    document.getElementById('summaryAnswered').textContent = answeredCount;
    document.getElementById('summarySkipped').textContent = examState.skippedQuestions.filter(skipped => skipped).length;
    document.getElementById('summaryMarked').textContent = examState.markedQuestions.filter(marked => marked).length;
    
    // Show confirmation modal
    document.getElementById('confirmationModal').style.display = 'flex';
}

function hideConfirmationModal() {
    document.getElementById('confirmationModal').style.display = 'none';
}

async function confirmSubmit() {
    hideConfirmationModal();
    await calculateResults();
}

function autoSubmitExam() {
    alert('সময় শেষ! পরীক্ষা স্বয়ংক্রিয়ভাবে জমা দেওয়া হচ্ছে।');
    calculateResults();
}

// Calculate results
async function calculateResults() {
    showLoading('ফলাফল গণনা করা হচ্ছে...');
    
    try {
        let score = 0;
        let correctAnswers = 0;
        let wrongAnswers = 0;
        let unattempted = 0;
        
        // Calculate scores
        examState.questions.forEach((question, index) => {
            const userAnswer = examState.userAnswers[index];
            
            if (userAnswer === null) {
                unattempted++;
            } else if (userAnswer === question.ans) {
                correctAnswers++;
                score += 1;
            } else {
                wrongAnswers++;
                score -= 0.5;
            }
        });
        
        // Ensure minimum score is 0
        score = Math.max(0, score);
        
        examState.endTime = new Date();
        const timeTaken = Math.floor((examState.endTime - examState.startTime) / 1000);
        
        // Prepare result data
        const resultData = {
            userId: auth.currentUser.uid,
            examConfig: examState.examConfig,
            score: score,
            totalQuestions: examState.questions.length,
            correctAnswers: correctAnswers,
            wrongAnswers: wrongAnswers,
            unattempted: unattempted,
            timeTaken: timeTaken,
            userAnswers: examState.userAnswers,
            questions: examState.questions.map(q => q.id),
            startTime: examState.startTime,
            endTime: examState.endTime,
            submittedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        // Save to Firestore
        await db.collection('results').add(resultData);
        
        // Save to localStorage for immediate display
        localStorage.setItem('lastResult', JSON.stringify({
            ...resultData,
            questions: examState.questions
        }));
        
        // Redirect to results page
        window.location.href = 'results.html';
        
    } catch (error) {
        console.error('Error calculating results:', error);
        alert('ফলাফল সংরক্ষণ করতে সমস্যা হয়েছে।');
    } finally {
        hideLoading();
    }
}

// Utility functions
function getExamTypeText(type) {
    const types = {
        'full': 'ফুল এক্সাম',
        'subject': 'সাবজেক্ট এক্সাম',
        'chapter': 'চ্যাপ্টার এক্সাম'
    };
    return types[type] || type;
}

function getSubjectText(subject) {
    const subjects = {
        'bangla': 'বাংলা',
        'english': 'ইংরেজি',
        'gk': 'সাধারণ জ্ঞান'
    };
    return subjects[subject] || subject;
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', function() {
    initializeTheme();
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);
    document.getElementById('logoutBtn').addEventListener('click', logout);
    
    initializeExam();
});

// Prevent accidental page refresh
window.addEventListener('beforeunload', function(e) {
    if (examState.questions.length > 0) {
        e.preventDefault();
        e.returnValue = 'আপনি যদি পৃষ্ঠা ছেড়ে যান তবে আপনার পরীক্ষার ডেটা হারিয়ে যাবে। আপনি কি নিশ্চিত?';
    }
}); 
