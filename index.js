// ─────────────────────────────────────────────
//  index.js  (type="module")
//  Public-facing logic — Firebase Firestore + Razorpay
// ─────────────────────────────────────────────

import { db, RAZORPAY_KEY_ID } from "./config.js";
import {
  collection, doc, getDoc,
  setDoc, addDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ─────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────

function genUsername() {
  return "IYC" + Math.floor(1000 + Math.random() * 9000);
}

function showLoader(msg) {
  const el = document.getElementById("loader-text") || document.getElementById("global-loader");
  if (document.getElementById("loader-text"))
    document.getElementById("loader-text").textContent = msg || "Loading...";
  const loader = document.getElementById("global-loader");
  if (loader) loader.classList.add("show");
}

function hideLoader() {
  const loader = document.getElementById("global-loader");
  if (loader) loader.classList.remove("show");
}

let _toastTimer;
function showMsg(msg, type = "info") {
  const t = document.getElementById("toast");
  if (!t) return;
  t.textContent = msg;
  t.className = "show " + type;
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => (t.className = ""), 3500);
}

// ─────────────────────────────────────────────
//  INIT
// ─────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  if (typeof AOS !== "undefined") AOS.init({ duration: 1000, once: false, offset: 80 });
  initOdometer();

  // Auto-open contact popup after 5 seconds
  setTimeout(() => {
    if (typeof window.openContactPopup === "function") {
      window.openContactPopup();
    }
  }, 5000);
});

function initOdometer() {
  const stats = document.querySelectorAll(".stat-num");
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      const el = entry.target;
      if (!el.getAttribute("data-target")) el.setAttribute("data-target", el.innerText.trim());
      const targetText = el.getAttribute("data-target");
      const match = targetText.match(/([\d\.]+)(.*)/);
      if (!match) return;
      const targetVal = parseFloat(match[1]);
      const suffix = match[2] || "";
      const isDecimal = targetText.includes(".");
      if (entry.isIntersecting) {
        if (el.dataset.counted === "true") return;
        el.dataset.counted = "true";
        const duration = 2000;
        let start = null;
        function step(ts) {
          if (!start) start = ts;
          const progress = Math.min((ts - start) / duration, 1);
          const current = progress * targetVal;
          if (progress < 1) { 
            el.innerText = (isDecimal ? current.toFixed(1) : Math.floor(current)) + suffix; 
            el.dataset.raf = requestAnimationFrame(step); 
          }
          else el.innerText = targetText;
        }
        el.dataset.raf = requestAnimationFrame(step);
      } else {
        el.dataset.counted = "false";
        if (el.dataset.raf) cancelAnimationFrame(+el.dataset.raf);
        el.innerText = (isDecimal ? "0.0" : "0") + suffix;
      }
    });
  }, { threshold: 0.1 });
  setTimeout(() => stats.forEach(s => observer.observe(s)), 500);
}

// ─────────────────────────────────────────────
//  PAYMENT MODAL
// ─────────────────────────────────────────────
let _currentCourse = "Yoga Program";
let _currentPlan   = "₹999";
let _currentType   = "online";
let _currentAmount = 999;

window.openModal = function (course, amount, type) {
  _currentCourse = course;
  _currentPlan   = amount;
  _currentType   = type || "online";
  _currentAmount = parseInt(amount.replace(/[^\d]/g, "")) || 999;

  document.getElementById("modalCourseName").textContent = course + " · Instant Access";
  document.getElementById("modalAmount").textContent     = amount;
  document.getElementById("paymentModal").classList.add("active");
};

window.closeModal = function () {
  document.getElementById("paymentModal").classList.remove("active");
};

document.getElementById("paymentModal")?.addEventListener("click", function (e) {
  if (e.target === this) window.closeModal();
});

// ─────────────────────────────────────────────
//  CONTACT POPUP MODAL
// ─────────────────────────────────────────────
window.openContactPopup = function () {
  document.getElementById("contactPopupModal")?.classList.add("active");
};
window.closeContactPopup = function () {
  document.getElementById("contactPopupModal")?.classList.remove("active");
};
document.getElementById("contactPopupModal")?.addEventListener("click", function (e) {
  if (e.target === this) window.closeContactPopup();
});

window.handleLeadFormSubmit = async function(event) {
  event.preventDefault();
  const name = document.getElementById("lead-name").value.trim();
  const phone = document.getElementById("lead-phone").value.trim();
  const program = document.getElementById("lead-program").value.trim();

  if (!name || !phone) {
    showMsg("⚠️ Name and Phone details are required!", "error");
    return;
  }

  showLoader("⏳ Saving Request...");
  try {
    await addDoc(collection(db, "leads"), {
      name,
      phone,
      program,
      source: "popup_form",
      createdAt: serverTimestamp()
    });
    hideLoader();
    showMsg("🎉 Request Sent! We will contact you soon.", "success");
    window.closeContactPopup();
  } catch (err) {
    hideLoader();
    showMsg("❌ Failed to send request: " + err.message, "error");
  }
};

// ─────────────────────────────────────────────
//  ENROLL → RAZORPAY → FIRESTORE
// ─────────────────────────────────────────────

window.handlePayment = async function () {
  const name  = document.getElementById("enroll-name").value.trim();
  const phone = document.getElementById("enroll-phone").value.trim();
  const email = document.getElementById("enroll-email").value.trim();

  if (!name || !phone || !email) {
    showMsg("⚠️ எல்லா details-ம் fill பண்ணுங்க!", "error");
    return;
  }

  window.closeModal();

  const options = {
    key:         "rzp_test_SYYT87fUBZlvEZ",
    amount:      _currentAmount * 100,
    currency:    "INR",
    name:        "Inner Compass Yoga",
    description: _currentCourse,
    prefill: { name, email, contact: phone },
    theme: { color: "#2d6a4f" },

    handler: async function (response) {
      showLoader("📥 Saving your enrollment...");
      try {
        await enrollStudent({
          name, phone, email,
          course:        _currentCourse,
          plan:          _currentPlan,
          type:          _currentType,
          amount:        _currentAmount,
          transactionId: response.razorpay_payment_id
        });
      } catch (err) {
        hideLoader();
        showMsg("❌ Enrollment save failed: " + err.message, "error");
      }
    },

    modal: {
      ondismiss: function () {
        showMsg("⚠️ Payment cancelled.", "error");
      }
    }
  };

  if (typeof Razorpay === "undefined") {
    showMsg("❌ Razorpay script not loaded. Check your HTML.", "error");
    return;
  }
  new Razorpay(options).open();
};

async function enrollStudent({ name, phone, email, course, plan, type, amount, transactionId }) {
  let username, exists = true;
  let attempts = 0;
  while (exists && attempts < 10) {
    username = genUsername();
    const snap = await getDoc(doc(db, "students", username));
    exists = snap.exists();
    attempts++;
  }

  const now = new Date().toISOString();

  await setDoc(doc(db, "students", username), {
    username,
    name,
    phone,
    email,
    course,
    plan,
    type,
    joinedAt: now,
    attendanceCount: 0
  });

  await addDoc(collection(db, "payments"), {
    username,
    name,
    phone,
    email,
    course,
    plan,
    amount,
    transactionId,
    paidAt: serverTimestamp()
  });

  hideLoader();

  document.getElementById("show-username").textContent = username;
  document.getElementById("show-txn").textContent      = transactionId;
  document.getElementById("credsModal").classList.add("active");

  showMsg("🎉 Payment Successful! Save your credentials.", "success");
}

window.closeCredsModal = function() {
  document.getElementById("credsModal").classList.remove("active");
};

// ─────────────────────────────────────────────
//  PROGRAM TABS
// ─────────────────────────────────────────────
window.switchProgramTab = function (type) {
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
  document.getElementById("btn-" + type)?.classList.add("active");
  document.querySelectorAll(".program-tab-content").forEach(c => c.classList.remove("active"));
  document.getElementById(type + "-programs")?.classList.add("active");
};