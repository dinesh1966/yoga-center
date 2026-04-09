// ─────────────────────────────────────────────
//  firebase-config.js
//  Central Firebase initialization — import this in index.js and admin.js
// ─────────────────────────────────────────────

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-analytics.js";

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyB2A1-k-BqC6cJ1JiH1kzS0sm5jdt-vRZY",
  authDomain: "innercommpass-yoga.firebaseapp.com",
  projectId: "innercommpass-yoga",
  storageBucket: "innercommpass-yoga.firebasestorage.app",
  messagingSenderId: "296626080361",
  appId: "1:296626080361:web:7cf2e49f1f6309ef4d30f8",
  measurementId: "G-4NG5VE37R0"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const analytics = getAnalytics(app);

// ─── Razorpay Key ─────────────────────────────
// Replace with your actual Razorpay Key ID from https://dashboard.razorpay.com
export const RAZORPAY_KEY_ID = "rzp_test_SYYT87fUBZlvEZ";

// ─── Admin Password ───────────────────────────
// Change this to a strong password before going live
export const ADMIN_PASSWORD = "admin@1234";