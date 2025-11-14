// Authentication functions
async function login(email, password) {
    try {
        showLoading('লগইন হচ্ছে...');
        const userCredential = await auth.signInWithEmailAndPassword(email, password);
        console.log('User logged in:', userCredential.user);
        return { success: true, user: userCredential.user };
    } catch (error) {
        console.error('Login error:', error);
        return { success: false, error: getAuthErrorMessage(error.code) };
    } finally {
        hideLoading();
    }
}

async function signup(email, password, userData) {
    try {
        showLoading('অ্যাকাউন্ট তৈরি হচ্ছে...');
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        const user = userCredential.user;
        
        // Save additional user data to Firestore
        await db.collection('users').doc(user.uid).set({
            email: user.email,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            status: 'pending',
            role: 'user',
            ...userData
        });
        
        console.log('User created:', user);
        return { success: true, user: user };
    } catch (error) {
        console.error('Signup error:', error);
        return { success: false, error: getAuthErrorMessage(error.code) };
    } finally {
        hideLoading();
    }
}

async function loginWithGoogle() {
    try {
        showLoading('গুগল লগইন হচ্ছে...');
        const provider = new firebase.auth.GoogleAuthProvider();
        const userCredential = await auth.signInWithPopup(provider);
        
        // Check if user exists in Firestore
        const userDoc = await db.collection('users').doc(userCredential.user.uid).get();
        
        if (!userDoc.exists) {
            // First time Google login - create user record
            await db.collection('users').doc(userCredential.user.uid).set({
                email: userCredential.user.email,
                name: userCredential.user.displayName,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                status: 'pending',
                role: 'user'
            });
        }
        
        console.log('Google login successful:', userCredential.user);
        return { success: true, user: userCredential.user };
    } catch (error) {
        console.error('Google login error:', error);
        return { success: false, error: getAuthErrorMessage(error.code) };
    } finally {
        hideLoading();
    }
}

async function logout() {
    try {
        await auth.signOut();
        window.location.href = 'index.html';
    } catch (error) {
        console.error('Logout error:', error);
    }
}

function getAuthErrorMessage(errorCode) {
    const messages = {
        'auth/invalid-email': 'ইমেইল ঠিকানা সঠিক নয়',
        'auth/user-disabled': 'এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে',
        'auth/user-not-found': 'এই ইমেইল দিয়ে কোন অ্যাকাউন্ট নেই',
        'auth/wrong-password': 'পাসওয়ার্ড ভুল হয়েছে',
        'auth/email-already-in-use': 'এই ইমেইল দিয়ে ইতিমধ্যে একটি অ্যাকাউন্ট আছে',
        'auth/weak-password': 'পাসওয়ার্ড খুব দুর্বল, দয়া করে শক্তিশালী পাসওয়ার্ড ব্যবহার করুন',
        'auth/network-request-failed': 'নেটওয়ার্ক সমস্যা, দয়া করে আবার চেষ্টা করুন'
    };
    
    return messages[errorCode] || 'একটি সমস্যা হয়েছে, দয়া করে আবার চেষ্টা করুন';
}

// UI helper functions
function showLoading(message = 'লোড হচ্ছে...') {
    // Create or show loading overlay
    let loadingOverlay = document.getElementById('loadingOverlay');
    if (!loadingOverlay) {
        loadingOverlay = document.createElement('div');
        loadingOverlay.id = 'loadingOverlay';
        loadingOverlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.7);
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 9999;
            color: white;
            font-size: 1.2rem;
        `;
        document.body.appendChild(loadingOverlay);
    }
    
    loadingOverlay.innerHTML = `
        <div class="loading-content" style="text-align: center;">
            <div class="spinner" style="
                width: 40px;
                height: 40px;
                border: 4px solid #f3f3f3;
                border-top: 4px solid #3498db;
                border-radius: 50%;
                animation: spin 1s linear infinite;
                margin: 0 auto 1rem;
            "></div>
            <p>${message}</p>
        </div>
    `;
    loadingOverlay.style.display = 'flex';
}

function hideLoading() {
    const loadingOverlay = document.getElementById('loadingOverlay');
    if (loadingOverlay) {
        loadingOverlay.style.display = 'none';
    }
}

// Make functions available globally
window.login = login;
window.signup = signup;
window.loginWithGoogle = loginWithGoogle;
window.logout = logout; 
