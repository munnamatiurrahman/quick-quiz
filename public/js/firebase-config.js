// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCB-cS4hjWROhYwL3ttuAxe3fdmNfeXwkw",
  authDomain: "quick-quiz-v2.firebaseapp.com",
  projectId: "quick-quiz-v2",
  storageBucket: "quick-quiz-v2.firebasestorage.app",
  messagingSenderId: "167634377622",
  appId: "1:167634377622:web:9f193deb992f5780cd9bb7",
  measurementId: "G-G2VYMMCSHK"
};

// Initialize Firebase with error handling
try {
    // Check if Firebase is already initialized
    if (!firebase.apps.length) {
        // Initialize Firebase
        const app = initializeApp(firebaseConfig);
        console.log("Firebase initialized successfully");
        
        // Initialize services
        const auth = getAuth(app);
        const db = getFirestore(app);
        const analytics = getAnalytics(app);
        
        // Make available globally
        window.firebaseApp = app;
        window.auth = auth;
        window.db = db;
        window.analytics = analytics;
        
        console.log("Firebase Auth, Firestore and Analytics initialized");
    } else {
        // Use existing app
        window.firebaseApp = firebase.app();
        window.auth = getAuth(firebase.app());
        window.db = getFirestore(firebase.app());
        window.analytics = getAnalytics(firebase.app());
        console.log("Using existing Firebase app");
    }
} catch (error) {
    console.error("Firebase initialization error:", error);
}