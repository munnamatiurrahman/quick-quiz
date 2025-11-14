// Admin Panel Main JavaScript
class AdminPanel {
    constructor() {
        this.currentUser = null;
        this.isInitialized = false;
        this.firebase = null;
        this.init();
    }

    async init() {
        console.log('Admin panel initializing...');
        
        // Initialize theme
        this.initTheme();
        
        // Wait for Firebase and initialize
        await this.waitForFirebase();
        
        // Setup auth state listener
        this.setupAuthListener();
        
        // Setup event listeners
        this.setupEventListeners();
    }

    initTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
        
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            themeToggle.textContent = savedTheme === 'light' ? '🌙' : '☀️';
        }
    }

    async waitForFirebase() {
        return new Promise((resolve) => {
            const checkFirebase = () => {
                if (window.auth && window.db && window.firebase) {
                    console.log('Firebase services available');
                    this.firebase = window.firebase;
                    this.hideLoadingScreen();
                    resolve(true);
                } else {
                    console.log('Waiting for Firebase...');
                    setTimeout(checkFirebase, 100);
                }
            };
            checkFirebase();
        });
    }

    hideLoadingScreen() {
        const loadingScreen = document.getElementById('loadingScreen');
        const adminContent = document.getElementById('adminContent');
        
        if (loadingScreen) loadingScreen.style.display = 'none';
        if (adminContent) adminContent.style.display = 'block';
    }

    setupAuthListener() {
        if (!window.auth) {
            console.error('Firebase auth not available');
            return;
        }

        window.auth.onAuthStateChanged(async (user) => {
            if (user) {
                console.log('User detected:', user.email);
                this.currentUser = user;
                const isAdmin = await this.checkAdminAuth();
                
                if (isAdmin) {
                    console.log('Admin access granted');
                    this.isInitialized = true;
                    this.loadInitialData();
                } else {
                    console.log('Admin access denied');
                    window.location.href = 'index.html';
                }
            } else {
                console.log('No user, redirecting to login');
                window.location.href = 'login.html';
            }
        });
    }

    setupEventListeners() {
        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.logout());
        }

        // Theme toggle
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            themeToggle.addEventListener('click', () => this.toggleTheme());
        }

        // Tab buttons
        const tabButtons = document.querySelectorAll('.tab-btn');
        tabButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const tabName = e.target.getAttribute('onclick')?.replace("openTab('", "").replace("')", "");
                if (tabName) this.openTab(tabName);
            });
        });

        // JSON Upload button
        const uploadBtn = document.getElementById('uploadJSONBtn');
        if (uploadBtn) {
            uploadBtn.addEventListener('click', () => this.uploadJSON());
        }

        // Subject filter
        const subjectFilter = document.getElementById('subjectFilter');
        if (subjectFilter) {
            subjectFilter.addEventListener('change', () => this.loadQuestions());
        }
    }

    async checkAdminAuth() {
        try {
            if (!this.currentUser) {
                console.log('No current user');
                return false;
            }

            const userDoc = await window.db.collection('users').doc(this.currentUser.uid).get();
            
            if (!userDoc.exists) {
                console.log('User document not found');
                return false;
            }

            const userData = userDoc.data();
            if (userData.role !== 'admin') {
                console.log('User is not admin:', userData.role);
                return false;
            }

            console.log('Admin authentication successful');
            return true;
            
        } catch (error) {
            console.error('Admin auth check failed:', error);
            return false;
        }
    }

    async loadInitialData() {
        if (!this.isInitialized) return;
        
        console.log('Loading initial data...');
        await this.loadPendingUsers();
        await this.loadAllUsers();
        await this.loadQuestionsStats();
        this.initializeSubjectFilter();
    }

    // Tab Management
    openTab(tabName) {
        // Hide all tab contents
        const tabContents = document.getElementsByClassName('tab-content');
        for (let tabContent of tabContents) {
            tabContent.classList.remove('active');
        }

        // Remove active class from all tab buttons
        const tabButtons = document.getElementsByClassName('tab-btn');
        for (let tabButton of tabButtons) {
            tabButton.classList.remove('active');
        }

        // Show the selected tab content and activate the button
        const targetTab = document.getElementById(tabName);
        const activeButton = event?.currentTarget || document.querySelector(`[onclick*="${tabName}"]`);
        
        if (targetTab) targetTab.classList.add('active');
        if (activeButton) activeButton.classList.add('active');

        // Load tab-specific data
        switch(tabName) {
            case 'users':
                this.loadPendingUsers();
                this.loadAllUsers();
                break;
            case 'questions':
                this.loadQuestionsStats();
                this.loadQuestions();
                break;
            case 'upload':
                // Nothing extra to load
                break;
            case 'stats':
                this.loadStatistics();
                break;
        }
    }

    // Users Management
    async loadPendingUsers() {
        const container = document.getElementById('pendingUsers');
        if (!container) return;
        
        container.innerHTML = '<div class="loading">লোড হচ্ছে...</div>';

        try {
            const snapshot = await window.db.collection('users')
                .where('status', '==', 'pending')
                .get();

            container.innerHTML = '';

            if (snapshot.empty) {
                container.innerHTML = '<div class="no-data">কোন পেন্ডিং ব্যবহারকারী নেই</div>';
                return;
            }

            snapshot.forEach(doc => {
                const user = doc.data();
                const userCard = this.createUserCard(doc.id, user, true);
                container.appendChild(userCard);
            });
        } catch (error) {
            console.error('Error loading pending users:', error);
            container.innerHTML = '<div class="error">লোড করতে সমস্যা</div>';
        }
    }

    async loadAllUsers() {
        const container = document.getElementById('allUsers');
        if (!container) return;
        
        container.innerHTML = '<div class="loading">লোড হচ্ছে...</div>';

        try {
            const snapshot = await window.db.collection('users')
                .orderBy('createdAt', 'desc')
                .limit(50)
                .get();

            container.innerHTML = '';

            if (snapshot.empty) {
                container.innerHTML = '<div class="no-data">কোন ব্যবহারকারী নেই</div>';
                return;
            }

            snapshot.forEach(doc => {
                const user = doc.data();
                const userCard = this.createUserCard(doc.id, user, false);
                container.appendChild(userCard);
            });
        } catch (error) {
            console.error('Error loading all users:', error);
            container.innerHTML = '<div class="error">লোড করতে সমস্যা</div>';
        }
    }

    createUserCard(userId, user, isPending) {
        const card = document.createElement('div');
        card.className = `user-card ${isPending ? 'pending' : 'approved'}`;
        
        const firstLetter = user.name ? user.name.charAt(0).toUpperCase() : user.email.charAt(0).toUpperCase();
        
        card.innerHTML = `
            <div class="user-header">
                <div class="user-avatar">${firstLetter}</div>
                <div class="user-info">
                    <h4>${user.name || 'নাম নেই'}</h4>
                    <div class="email">${user.email}</div>
                </div>
            </div>
            <div class="user-details">
                <div class="user-detail">
                    <span>স্ট্যাটাস:</span>
                    <span class="status ${user.status}">${this.getStatusText(user.status)}</span>
                </div>
                <div class="user-detail">
                    <span>রোল:</span>
                    <span>${user.role || 'user'}</span>
                </div>
                <div class="user-detail">
                    <span>ডিপার্টমেন্ট:</span>
                    <span>${user.department || 'নেই'}</span>
                </div>
                <div class="user-detail">
                    <span>নিবন্ধন:</span>
                    <span>${this.formatDate(user.createdAt)}</span>
                </div>
            </div>
            <div class="user-actions">
                ${isPending ? `
                    <button class="btn btn-success" onclick="window.adminPanel.approveUser('${userId}')">অনুমোদন করুন</button>
                    <button class="btn btn-danger" onclick="window.adminPanel.rejectUser('${userId}')">রিজেক্ট করুন</button>
                ` : `
                    <button class="btn btn-primary" onclick="window.adminPanel.viewUserDetails('${userId}')">বিস্তারিত</button>
                `}
            </div>
        `;
        
        return card;
    }

    async approveUser(userId) {
        if (!confirm('আপনি কি এই ব্যবহারকারীকে অনুমোদন করতে চান?')) return;

        try {
            await window.db.collection('users').doc(userId).update({
                status: 'approved',
                approvedAt: window.firebase.firestore.FieldValue.serverTimestamp()
            });
            
            this.showNotification('ব্যবহারকারী সফলভাবে অনুমোদিত হয়েছে', 'success');
            this.loadPendingUsers();
            this.loadAllUsers();
        } catch (error) {
            console.error('Error approving user:', error);
            this.showNotification('অনুমোদন করতে সমস্যা', 'error');
        }
    }

    async rejectUser(userId) {
        if (!confirm('আপনি কি এই ব্যবহারকারীকে রিজেক্ট করতে চান?')) return;

        try {
            await window.db.collection('users').doc(userId).delete();
            this.showNotification('ব্যবহারকারী রিজেক্ট করা হয়েছে', 'success');
            this.loadPendingUsers();
            this.loadAllUsers();
        } catch (error) {
            console.error('Error rejecting user:', error);
            this.showNotification('রিজেক্ট করতে সমস্যা', 'error');
        }
    }

    // Questions Management
    async loadQuestionsStats() {
        try {
            const subjects = ['bangla', 'english', 'gk'];
            let total = 0;

            for (const subject of subjects) {
                const snapshot = await window.db.collection('questions')
                    .where('subject', '==', subject)
                    .get();
                
                const count = snapshot.size;
                const element = document.getElementById(`${subject}Questions`);
                if (element) {
                    element.textContent = count;
                }
                total += count;
            }

            const totalElement = document.getElementById('totalQuestions');
            if (totalElement) {
                totalElement.textContent = total;
            }
        } catch (error) {
            console.error('Error loading questions stats:', error);
        }
    }

    async loadQuestions() {
        const container = document.getElementById('questionsList');
        if (!container) return;
        
        container.innerHTML = '<div class="loading">প্রশ্ন লোড হচ্ছে...</div>';

        const subjectFilter = document.getElementById('subjectFilter');
        const subjectFilterValue = subjectFilter ? subjectFilter.value : '';

        try {
            let query = window.db.collection('questions');
            
            if (subjectFilterValue) {
                query = query.where('subject', '==', subjectFilterValue);
            }

            const snapshot = await query.orderBy('createdAt', 'desc').limit(50).get();
            container.innerHTML = '';

            if (snapshot.empty) {
                container.innerHTML = '<div class="no-data">কোন প্রশ্ন পাওয়া যায়নি</div>';
                return;
            }

            snapshot.forEach(doc => {
                const question = doc.data();
                const questionElement = this.createQuestionElement(doc.id, question);
                container.appendChild(questionElement);
            });
        } catch (error) {
            console.error('Error loading questions:', error);
            container.innerHTML = '<div class="error">প্রশ্ন লোড করতে সমস্যা</div>';
        }
    }

    createQuestionElement(questionId, question) {
        const element = document.createElement('div');
        element.className = 'question-item';
        
        const optionsHtml = question.opts.map((opt, index) => `
            <div class="option ${index === question.ans ? 'correct' : ''}">
                ${String.fromCharCode(65 + index)}. ${opt}
            </div>
        `).join('');

        element.innerHTML = `
            <div class="question-text">${question.q}</div>
            <div class="question-options">${optionsHtml}</div>
            ${question.rationale ? `<div class="question-rationale"><strong>ব্যাখ্যা:</strong> ${question.rationale}</div>` : ''}
            <div class="question-meta">
                <span>সাবজেক্ট: ${this.getSubjectText(question.subject)} | চ্যাপ্টার: ${question.chapter}</span>
                <button class="btn btn-danger" onclick="window.adminPanel.deleteQuestion('${questionId}')">ডিলিট</button>
            </div>
        `;
        
        return element;
    }

    async deleteQuestion(questionId) {
        if (!confirm('আপনি কি এই প্রশ্নটি ডিলিট করতে চান?')) return;

        try {
            await window.db.collection('questions').doc(questionId).delete();
            this.showNotification('প্রশ্ন ডিলিট করা হয়েছে', 'success');
            this.loadQuestions();
            this.loadQuestionsStats();
        } catch (error) {
            console.error('Error deleting question:', error);
            this.showNotification('ডিলিট করতে সমস্যা', 'error');
        }
    }

    // JSON Upload
    async uploadJSON() {
        const fileInput = document.getElementById('jsonFile');
        const subject = document.getElementById('uploadSubject');
        const chapter = document.getElementById('uploadChapter');

        if (!fileInput || !fileInput.files[0]) {
            this.showUploadMessage('দয়া করে একটি JSON ফাইল সিলেক্ট করুন', 'error');
            return;
        }

        if (!subject || !subject.value || !chapter || !chapter.value) {
            this.showUploadMessage('দয়া করে সাবজেক্ট এবং চ্যাপ্টার নির্বাচন করুন', 'error');
            return;
        }

        const file = fileInput.files[0];
        const subjectValue = subject.value;
        const chapterValue = chapter.value;
        
        if (file.size > 2 * 1024 * 1024) {
            this.showUploadMessage('ফাইলের সাইজ 2MB এর বেশি হতে পারবে না', 'error');
            return;
        }

        try {
            this.showUploadProgress(0);
            const fileReader = new FileReader();
            
            fileReader.onload = async (e) => {
                try {
                    const questions = JSON.parse(e.target.result);
                    
                    if (!Array.isArray(questions)) {
                        throw new Error('JSON must be an array of questions');
                    }

                    let successCount = 0;
                    let errorCount = 0;

                    for (let i = 0; i < questions.length; i++) {
                        try {
                            const question = questions[i];
                            
                            if (!question.q || !question.opts || !Array.isArray(question.opts)) {
                                console.warn('Invalid question format:', question);
                                errorCount++;
                                continue;
                            }

                            await window.db.collection('questions').add({
                                q: question.q,
                                opts: question.opts,
                                ans: question.ans !== undefined ? question.ans : 0,
                                rationale: question.rationale || '',
                                subject: subjectValue,
                                chapter: chapterValue,
                                createdAt: window.firebase.firestore.FieldValue.serverTimestamp(),
                                random: Math.random()
                            });

                            successCount++;
                        } catch (error) {
                            console.error('Error adding question:', error);
                            errorCount++;
                        }

                        const progress = ((i + 1) / questions.length) * 100;
                        this.showUploadProgress(progress);
                    }

                    let message = `সফলভাবে ${successCount}টি প্রশ্ন আপলোড হয়েছে`;
                    if (errorCount > 0) {
                        message += `, ${errorCount}টি প্রশ্নে ত্রুটি ছিল`;
                        this.showUploadMessage(message, 'warning');
                    } else {
                        this.showUploadMessage(message, 'success');
                    }
                    
                    // Reset form
                    fileInput.value = '';
                    chapter.value = '';
                    
                    // Refresh data
                    this.loadQuestionsStats();
                    this.loadQuestions();
                    
                } catch (error) {
                    console.error('Error processing JSON:', error);
                    this.showUploadMessage(`JSON প্রসেস করতে সমস্যা: ${error.message}`, 'error');
                }
            };

            fileReader.onerror = () => {
                this.showUploadMessage('ফাইল পড়তে সমস্যা', 'error');
            };

            fileReader.readAsText(file);

        } catch (error) {
            console.error('Upload error:', error);
            this.showUploadMessage('আপলোড করতে সমস্যা', 'error');
        }
    }

    // Statistics
    async loadStatistics() {
        try {
            const usersSnapshot = await window.db.collection('users').get();
            const pendingSnapshot = await window.db.collection('users').where('status', '==', 'pending').get();
            const approvedSnapshot = await window.db.collection('users').where('status', '==', 'approved').get();
            const resultsSnapshot = await window.db.collection('results').get();

            const totalUsersElement = document.getElementById('totalUsers');
            const pendingCountElement = document.getElementById('pendingCount');
            const approvedUsersElement = document.getElementById('approvedUsers');
            const totalExamsElement = document.getElementById('totalExams');

            if (totalUsersElement) totalUsersElement.textContent = usersSnapshot.size;
            if (pendingCountElement) pendingCountElement.textContent = pendingSnapshot.size;
            if (approvedUsersElement) approvedUsersElement.textContent = approvedSnapshot.size;
            if (totalExamsElement) totalExamsElement.textContent = resultsSnapshot.size;

        } catch (error) {
            console.error('Error loading statistics:', error);
        }
    }

    // Utility Methods
    getStatusText(status) {
        const statusMap = {
            'pending': 'পেন্ডিং',
            'approved': 'অনুমোদিত',
            'rejected': 'রিজেক্টেড'
        };
        return statusMap[status] || status;
    }

    getSubjectText(subject) {
        const subjects = {
            'bangla': 'বাংলা',
            'english': 'ইংরেজি',
            'gk': 'সাধারণ জ্ঞান'
        };
        return subjects[subject] || subject;
    }

    formatDate(timestamp) {
        if (!timestamp) return 'অজানা';
        try {
            const date = timestamp.toDate();
            return date.toLocaleDateString('bn-BD');
        } catch (error) {
            return 'অজানা';
        }
    }

    showNotification(message, type) {
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 1rem 2rem;
            border-radius: 0.5rem;
            color: white;
            z-index: 10000;
            background: ${type === 'success' ? '#10b981' : '#ef4444'};
            animation: slideInRight 0.3s ease-out;
        `;
        
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 3000);
    }

    showUploadMessage(message, type) {
        const messageDiv = document.getElementById('uploadMessage');
        if (messageDiv) {
            messageDiv.textContent = message;
            messageDiv.className = `upload-message ${type}`;
            messageDiv.style.display = 'block';
        }
    }

    showUploadProgress(percent) {
        const progressDiv = document.getElementById('uploadProgress');
        const progressFill = progressDiv ? progressDiv.querySelector('.progress-fill') : null;
        const progressText = progressDiv ? progressDiv.querySelector('.progress-text') : null;

        if (progressDiv) {
            progressDiv.style.display = 'block';
            if (progressFill) progressFill.style.width = `${percent}%`;
            if (progressText) progressText.textContent = `${Math.round(percent)}%`;
        }
    }

    initializeSubjectFilter() {
        const subjectFilter = document.getElementById('subjectFilter');
        if (subjectFilter) {
            subjectFilter.innerHTML = `
                <option value="">সব সাবজেক্ট</option>
                <option value="bangla">বাংলা</option>
                <option value="english">ইংরেজি</option>
                <option value="gk">সাধারণ জ্ঞান</option>
            `;
        }
    }

    toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            themeToggle.textContent = newTheme === 'light' ? '🌙' : '☀️';
        }
    }

    logout() {
        if (window.auth) {
            window.auth.signOut().then(() => {
                window.location.href = 'index.html';
            }).catch((error) => {
                console.error('Logout error:', error);
            });
        } else {
            window.location.href = 'index.html';
        }
    }

    viewUserDetails(userId) {
        alert('ব্যবহারকারী বিস্তারিত দেখানো হবে - এই ফিচারটি শীঘ্রই আসছে!');
    }
}

// Initialize admin panel when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.adminPanel = new AdminPanel();
});

// Global functions for HTML onclick events
window.openTab = (tabName) => {
    if (window.adminPanel) {
        window.adminPanel.openTab(tabName);
    }
};

window.uploadJSON = () => {
    if (window.adminPanel) {
        window.adminPanel.uploadJSON();
    }
};

window.loadQuestions = () => {
    if (window.adminPanel) {
        window.adminPanel.loadQuestions();
    }
};