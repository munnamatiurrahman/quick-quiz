// Theme management
function initializeTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeButton(savedTheme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateThemeButton(newTheme);
}

function updateThemeButton(theme) {
    const themeBtn = document.getElementById('themeToggle');
    themeBtn.textContent = theme === 'light' ? '🌙' : '☀️';
}

// Navigation and auth state management
function updateNavigation() {
    const user = auth.currentUser;
    const loginLink = document.getElementById('loginLink');
    const signupLink = document.getElementById('signupLink');
    const adminLink = document.getElementById('adminLink');
    const logoutBtn = document.getElementById('logoutBtn');

    if (user) {
        loginLink.style.display = 'none';
        signupLink.style.display = 'none';
        logoutBtn.style.display = 'block';
        
        // Check if user is admin
        checkAdminStatus(user.uid);
    } else {
        loginLink.style.display = 'block';
        signupLink.style.display = 'block';
        adminLink.style.display = 'none';
        logoutBtn.style.display = 'none';
    }
}

async function checkAdminStatus(uid) {
    try {
        const userDoc = await db.collection('users').doc(uid).get();
        if (userDoc.exists && userDoc.data().role === 'admin') {
            document.getElementById('adminLink').style.display = 'block';
        }
    } catch (error) {
        console.error('Error checking admin status:', error);
    }
}

// Exam type selection
let selectedExamType = '';
let selectedSubject = '';
let selectedChapter = '';
let selectedDepartment = '';

function selectExamType(type) {
    selectedExamType = type;
    const examConfig = document.getElementById('examConfig');
    const subjectSection = document.getElementById('subjectSection');
    const chapterSection = document.getElementById('chapterSection');
    
    examConfig.style.display = 'block';
    
    // Scroll to config section
    examConfig.scrollIntoView({ behavior: 'smooth' });
    
    // Show/hide sections based on exam type
    if (type === 'subject') {
        subjectSection.style.display = 'block';
        chapterSection.style.display = 'none';
        loadSubjects();
    } else if (type === 'chapter') {
        subjectSection.style.display = 'block';
        chapterSection.style.display = 'block';
        loadSubjects();
    } else {
        subjectSection.style.display = 'none';
        chapterSection.style.display = 'none';
    }
}

async function loadSubjects() {
    const subjectSelect = document.getElementById('subjectSelect');
    subjectSelect.innerHTML = '<option value="">লোড হচ্ছে...</option>';
    
    try {
        const snapshot = await db.collection('subjects').get();
        subjectSelect.innerHTML = '<option value="">সাবজেক্ট সিলেক্ট করুন</option>';
        
        snapshot.forEach(doc => {
            const option = document.createElement('option');
            option.value = doc.id;
            option.textContent = doc.data().name;
            subjectSelect.appendChild(option);
        });
    } catch (error) {
        console.error('Error loading subjects:', error);
        subjectSelect.innerHTML = '<option value="">লোড করতে সমস্যা</option>';
    }
}

function onSubjectChange() {
    const subjectSelect = document.getElementById('subjectSelect');
    selectedSubject = subjectSelect.value;
    
    if (selectedExamType === 'chapter' && selectedSubject) {
        loadChapters(selectedSubject);
    }
}

async function loadChapters(subject) {
    const chapterSelect = document.getElementById('chapterSelect');
    chapterSelect.innerHTML = '<option value="">লোড হচ্ছে...</option>';
    
    try {
        const snapshot = await db.collection('chapters')
            .where('subject', '==', subject)
            .get();
            
        chapterSelect.innerHTML = '<option value="">চ্যাপ্টার সিলেক্ট করুন</option>';
        
        snapshot.forEach(doc => {
            const option = document.createElement('option');
            option.value = doc.id;
            option.textContent = doc.data().name;
            chapterSelect.appendChild(option);
        });
    } catch (error) {
        console.error('Error loading chapters:', error);
        chapterSelect.innerHTML = '<option value="">লোড করতে সমস্যা</option>';
    }
}

function onChapterChange() {
    const chapterSelect = document.getElementById('chapterSelect');
    selectedChapter = chapterSelect.value;
}

function onDepartmentChange() {
    const departmentSelect = document.getElementById('departmentSelect');
    selectedDepartment = departmentSelect.value;
}

function startExam() {
    if (!auth.currentUser) {
        alert('দয়া করে প্রথমে লগইন করুন');
        window.location.href = 'login.html';
        return;
    }

    let examConfig = {
        type: selectedExamType,
        department: selectedDepartment
    };

    if (selectedExamType === 'subject') {
        if (!selectedSubject) {
            alert('দয়া করে একটি সাবজেক্ট সিলেক্ট করুন');
            return;
        }
        examConfig.subject = selectedSubject;
    } else if (selectedExamType === 'chapter') {
        if (!selectedSubject || !selectedChapter) {
            alert('দয়া করে একটি সাবজেক্ট এবং চ্যাপ্টার সিলেক্ট করুন');
            return;
        }
        examConfig.subject = selectedSubject;
        examConfig.chapter = selectedChapter;
    }

    // Store exam config in localStorage and redirect
    localStorage.setItem('examConfig', JSON.stringify(examConfig));
    window.location.href = 'exam.html';
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeTheme();
    
    // Add event listeners
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);
    document.getElementById('logoutBtn').addEventListener('click', logout);
    document.getElementById('subjectSelect').addEventListener('change', onSubjectChange);
    document.getElementById('chapterSelect').addEventListener('change', onChapterChange);
    document.getElementById('departmentSelect').addEventListener('change', onDepartmentChange);
    
    // Set up auth state observer
    auth.onAuthStateChanged((user) => {
        updateNavigation();
    });
}); 
