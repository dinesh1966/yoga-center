// ─────────────────────────────────────────────
//  admin.js  (type="module")
//  Admin Dashboard — Firebase Firestore (real-time via onSnapshot)
// ─────────────────────────────────────────────

import { db, ADMIN_PASSWORD } from "./config.js";
import {
  collection, doc, getDoc, getDocs,
  updateDoc, onSnapshot, query, addDoc,
  where, orderBy, Timestamp, serverTimestamp, increment
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ─────────────────────────────────────────────
//  LEVELS DATA
// ─────────────────────────────────────────────
const LEVELS_DATA = [
  { title: "வளர்ச்சி நிலை 1",  subtitle: "Getting Started",    courses: ["யோகா அறிமுகம்",          "சுவாசப் பயிற்சி 1",   "எளிய ஆசனங்கள் 1",          "உடல் தளர்வு",          "மன ஒருமைப்பாடு"]         },
  { title: "வளர்ச்சி நிலை 2",  subtitle: "Basic Asanas",       courses: ["ஆசனங்கள் 2",              "சுவாசம் 2",           "சூர்ய நமஸ்காரம்",           "முத்திரைகள்",           "தியானம் 1"]               },
  { title: "வளர்ச்சி நிலை 3",  subtitle: "Breathing Mastery",  courses: ["பிராணாயாமம் 1",           "நாடி சுத்தி",         "கபாலபதி",                   "குளிர்ச்சி சுவாசங்கள்", "நுரையீரல் பயிற்சி"]     },
  { title: "வளர்ச்சி நிலை 4",  subtitle: "Sun Salutation",     courses: ["12 நிலைகள்",              "மந்திர யோகம்",        "வேகமான சூர்ய நமஸ்காரம்",   "நெகிழ்வுத் தன்மை",     "சக்தி ஓட்டம்"]           },
  { title: "வளர்ச்சி நிலை 5",  subtitle: "Balance & Focus",    courses: ["ஒற்றை கால் ஆசனங்கள்",   "பார்வை ஒருமைப்பாடு", "நரம்பு மண்டலம்",           "முதுகுத்தண்டு பலம்",   "மன அமைதி"]               },
  { title: "வளர்ச்சி நிலை 6",  subtitle: "Strength Building",  courses: ["தசை பலம்",               "உடல் உறுதி",          "தோள்பட்டை பயிற்சி",        "வயிற்றுப் பகுதி",      "சகிப்புத்தன்மை"]         },
  { title: "வளர்ச்சி நிலை 7",  subtitle: "Flexibility Plus",   courses: ["முதுகு வளைவு",           "கால் நீட்டிப்பு",     "இடுப்பு பயிற்சி",           "முழு உடல் நெகிழ்வு",   "தளர்வு நிலைகள்"]         },
  { title: "வளர்ச்சி நிலை 8",  subtitle: "Advanced Poses",     courses: ["சிரசாசனம்",              "மயூராசனம்",           "கடினமான ஆசனங்கள்",         "உயர்தர மூச்சுப் பயிற்சி", "ஆழ்நிலை தியானம்"]   },
  { title: "வளர்ச்சி நிலை 9",  subtitle: "Deep Meditation",    courses: ["சக்கர தியானம்",          "ஒலி அதிர்வுகள்",     "மௌன யோகம்",                "உள் உணர்வு",           "ஞான யோகம்"]              },
  { title: "வளர்ச்சி நிலை 10", subtitle: "Inner Peace",        courses: ["முழுமையான ஆரோக்கியம்",  "வாசி யோகம்",         "பேரின்ப நிலை",              "இயற்கை வாழ்வியல்",     "குரு உபதேசம்"]           }
];

function buildEmptyProgress() {
  return Array.from({ length: 10 }, (_, i) => ({
    level: i,
    courses: [false, false, false, false, false]
  }));
}

// ─────────────────────────────────────────────
//  SESSION HELPERS  (simple localStorage flag)
// ─────────────────────────────────────────────
function isAdminLoggedIn()    { return localStorage.getItem("adminAuth") === "true"; }
function setAdminLoggedIn()   { localStorage.setItem("adminAuth", "true"); }
function clearAdminSession()  { localStorage.removeItem("adminAuth"); }

// ─────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────
function showAdminMsg(msg) { alert(msg); }

function showLoader() {
  const el = document.getElementById("loader");
  if (el) el.style.display = "flex";
}
function hideLoader() {
  const el = document.getElementById("loader");
  if (el) el.style.display = "none";
}

/** Today as YYYY-MM-DD */
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Active unsubscribe handles so we can tear them down on logout
const _unsubs = [];
window._todayMarked = new Set();

// ─────────────────────────────────────────────
//  AUTH CHECK ON LOAD
// ─────────────────────────────────────────────
window.addEventListener("load", function () {
  if (isAdminLoggedIn()) {
    showAdminPanel();
  } else {
    document.getElementById("login-page").style.display = "flex";
    document.getElementById("admin-page").style.display = "none";
  }
});

// ─────────────────────────────────────────────
//  ADMIN LOGIN
// ─────────────────────────────────────────────
window.adminLogin = async function () {
  const password = document.getElementById("admin-pwd").value;
  if (password !== ADMIN_PASSWORD) {
    alert("❌ Incorrect password");
    return;
  }
  setAdminLoggedIn();
  showAdminPanel();
};

function showAdminPanel() {
  document.getElementById("login-page").style.display = "none";
  document.getElementById("admin-page").style.display = "block";
  startRealtimeStats();
  loadAllStudents();
  loadTodayAttendance();
  loadPayments();
}

window.adminLogout = function () {
  _unsubs.forEach(fn => fn());      // tear down onSnapshot listeners
  _unsubs.length = 0;
  clearAdminSession();
  document.getElementById("login-page").style.display = "flex";
  document.getElementById("admin-page").style.display = "none";
};

// ─────────────────────────────────────────────
//  REAL-TIME STATS
// ─────────────────────────────────────────────
function startRealtimeStats() {
  // Total students
  const unsubStudents = onSnapshot(collection(db, "students"), snap => {
    document.getElementById("total-students").innerText = snap.size;
  });

  // Today's attendance
  const today = todayStr();
  const unsubAtt = onSnapshot(
    query(collection(db, "attendance"), where("date", "==", today)),
    snap => { 
      document.getElementById("total-att").innerText = snap.size;
      window._todayMarked.clear();
      snap.forEach(d => window._todayMarked.add(d.data().username));
      
      // If we are viewing students tab, just re-render to reflect marked changes
      if (window._allStudents) {
         renderStudents(window._allStudents);
      }
    }
  );

  // Revenue + payment count
  const unsubPay = onSnapshot(collection(db, "payments"), snap => {
    let total = 0;
    snap.forEach(d => { total += d.data().amount || 0; });
    document.getElementById("total-revenue").innerText  = "₹" + total.toLocaleString("en-IN");
    document.getElementById("total-payments").innerText = snap.size;
  });

  _unsubs.push(unsubStudents, unsubAtt, unsubPay);
}

// ─────────────────────────────────────────────
//  LOAD STUDENTS
// ─────────────────────────────────────────────
async function loadAllStudents() {
  try {
    const snap = await getDocs(collection(db, "students"));
    window._allStudents = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderStudents(window._allStudents);
  } catch (e) {
    showAdminMsg("Error loading students: " + e.message);
  }
}

window.refreshStudents = loadAllStudents;

function renderStudents(students) {
  const tbody = document.getElementById("students-tbody");
  if (!tbody) return;

  if (students.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:30px;color:rgba(0,0,0,0.3)">No students enrolled yet</td></tr>';
    return;
  }

  tbody.innerHTML = students.map(s => {
    const isMarked = window._todayMarked.has(s.username);
    const attBtnHTML = isMarked
      ? `<button class="btn-progress" style="background:#e5e7eb; color:#9ca3af; border:2px solid #e5e7eb; padding:6px 12px; border-radius:50px; font-weight:700; font-size:0.8rem; cursor:not-allowed;" disabled>✅ Marked</button>`
      : `<button class="btn-progress" style="background:#fff; color:#25D366; border:2px solid #25D366; padding:6px 12px; border-radius:50px; font-weight:700; font-size:0.8rem; cursor:pointer;" data-action="mark-att" data-username="${s.username}" data-name="${s.name}" data-course="${s.course}" data-type="${s.type || "online"}">📅 Mark Present</button>`;

    return `
    <tr>
      <td><strong>${s.name}</strong><br><span style="color:var(--text-secondary);font-size:0.75rem">${s.phone}</span></td>
      <td><span class="badge-type ${s.type || "online"}">${(s.type || "online").toUpperCase()}</span></td>
      <td><span class="badge-course">${s.course}</span></td>
      <td><code style="color:#4d7a52;font-size:0.85rem">${s.username}</code></td>
      <td><span class="badge-plan">${s.plan}</span></td>
      <td><strong>${s.attendanceCount || 0} / 24</strong></td>
      <td>${s.joinedAt ? new Date(s.joinedAt).toLocaleDateString("en-IN") : "—"}</td>
      <td>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          ${attBtnHTML}
          <button class="btn-progress" style="background:#c9a96e; color:#fff; border:none; padding:6px 12px; border-radius:50px; font-weight:700; font-size:0.8rem; cursor:pointer;" 
                  data-action="manage-progress" data-username="${s.username}" data-name="${s.name}">📈 Progress</button>
        </div>
      </td>
    </tr>
  `;
  }).join("");
}

// ─────────────────────────────────────────────
//  MARK ATTENDANCE
// ─────────────────────────────────────────────
window.adminMarkAttendance = async function (username, name, course, type) {
  try {
    const today = todayStr();
    
    // Check if already marked
    const qCheck = query(
      collection(db, "attendance"),
      where("date", "==", today),
      where("username", "==", username)
    );
    const snap = await getDocs(qCheck);
    if (!snap.empty) {
      alert(`⚠️ ${name} already marked present for today (${today}).`);
      return;
    }

    // Add attendance record
    await addDoc(collection(db, "attendance"), {
      username,
      name,
      course,
      type,
      date: today,
      markedAt: serverTimestamp()
    });

    // Increment count on student doc
    await updateDoc(doc(db, "students", username), {
      attendanceCount: increment(1)
    });

    showAdminMsg(`✅ Attendance marked for ${name} (${today}).`);
    // No need to call loadAllStudents() since snapshot triggers render
  } catch (e) {
    showAdminMsg("Error marking attendance: " + e.message);
  }
};

// ─────────────────────────────────────────────
//  PROGRESS MODAL
// ─────────────────────────────────────────────
window.openProgressModal = function (username, name) {
  document.getElementById("p-student-name").textContent = name;
  document.getElementById("progress-modal").style.display = "flex";
  renderProgressGrid(username);
};

window.closeProgressModal = function () {
  document.getElementById("progress-modal").style.display = "none";
};

let _activeAdminUser = null;
let _activeAdminLvl  = null;

async function renderProgressGrid(username) {
  _activeAdminUser = username;

  const snap = await getDoc(doc(db, "students", username));
  const progress = snap.exists()
    ? (snap.data().progress || buildEmptyProgress())
    : buildEmptyProgress();

  const levelsDone = progress.filter(l => l.courses.every(c => c)).length;
  document.getElementById("p-count").textContent = levelsDone + " / 10 Levels Fully Completed";

  const grid = document.getElementById("progress-grid");
  grid.innerHTML = progress.map((lvl, idx) => {
    const isDone      = lvl.courses.every(c => c);
    const coursesDone = lvl.courses.filter(c => c).length;
    return `<div class="level-box ${isDone ? "done" : ""}" data-idx="${idx}">
      <div class="level-num">${idx + 1}</div>
      <div class="level-status">${isDone ? "✅ Done" : coursesDone + "/5 Done"}</div>
    </div>`;
  }).join("");
}

window.openAdminCourseDetail = async function (idx) {
  _activeAdminLvl = idx;

  const snap = await getDoc(doc(db, "students", _activeAdminUser));
  const progress = snap.exists()
    ? (snap.data().progress || buildEmptyProgress())
    : buildEmptyProgress();

  const lvl  = progress[idx];
  const info = LEVELS_DATA[idx];

  document.getElementById("ac-title").textContent = (idx + 1) + ". " + info.title;

  const list = document.getElementById("ac-list");
  list.innerHTML = info.courses.map((cName, cIdx) => `
    <div class="ac-item ${lvl.courses[cIdx] ? "done" : ""}" data-idx="${cIdx}">
      <span>${cName}</span>
      <span>${lvl.courses[cIdx] ? "✅" : "⏳"}</span>
    </div>
  `).join("");

  document.getElementById("admin-course-modal").style.display = "flex";
};

window.closeAdminCourseModal = function () {
  document.getElementById("admin-course-modal").style.display = "none";
};

window.adminToggleCourse = async function (cIdx) {
  if (!_activeAdminUser || _activeAdminLvl === null) return;
  try {
    showLoader();
    const ref  = doc(db, "students", _activeAdminUser);
    const snap = await getDoc(ref);
    const progress = snap.data().progress || buildEmptyProgress();
    progress[_activeAdminLvl].courses[cIdx] = !progress[_activeAdminLvl].courses[cIdx];
    await updateDoc(ref, { progress });
    hideLoader();
    window.openAdminCourseDetail(_activeAdminLvl);
    renderProgressGrid(_activeAdminUser);
  } catch (e) {
    hideLoader();
    showAdminMsg("Error: " + e.message);
  }
};

// ─────────────────────────────────────────────
//  LOAD ATTENDANCE
// ─────────────────────────────────────────────
async function loadAllAttendance(filterDate = null) {
  try {
    showLoader();
    let q;
    if (filterDate) {
      q = query(collection(db, "attendance"), where("date", "==", filterDate), orderBy("markedAt", "desc"));
    } else {
      q = query(collection(db, "attendance"), orderBy("markedAt", "desc"));
    }
    const snap = await getDocs(q);
    const records = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderAttendance(records);
    hideLoader();
  } catch (e) {
    hideLoader();
    // Fallback if the composite index doesn't exist for where+orderBy
    if (e.message.includes("index")) {
       try {
          const qFallback = query(collection(db, "attendance"), where("date", "==", filterDate));
          const snapFallback = await getDocs(qFallback);
          let recordsFallback = snapFallback.docs.map(d => ({ id: d.id, ...d.data() }));
          // Sort manually
          recordsFallback.sort((a,b) => (b.markedAt?.seconds || 0) - (a.markedAt?.seconds || 0));
          renderAttendance(recordsFallback);
       } catch(e2) {
          showAdminMsg("Error loading attendance: " + e2.message);
       }
    } else {
       showAdminMsg("Error loading attendance: " + e.message);
    }
  }
}

async function loadTodayAttendance() {
  const today = todayStr();
  const input = document.getElementById("filter-date");
  if (input) input.value = today;
  await loadAllAttendance(today);
}

window.filterByDate = async function () {
  const d = document.getElementById("filter-date").value;
  await loadAllAttendance(d || null);
};

window.showAllAtt = async function () {
  const input = document.getElementById("filter-date");
  if (input) input.value = "";
  await loadAllAttendance();
};

window.loadTodayAttendance = loadTodayAttendance;

function renderAttendance(list) {
  const tbody = document.getElementById("att-tbody");
  if (!tbody) return;
  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:30px;color:rgba(0,0,0,0.3)">No attendance records found</td></tr>';
    return;
  }
  tbody.innerHTML = list.map(a => `
    <tr>
      <td>${a.date}</td>
      <td><strong>${a.name}</strong></td>
      <td><span class="badge-type ${a.type || "online"}">${(a.type || "online").toUpperCase()}</span></td>
      <td>${a.course}</td>
      <td><span class="att-present">✅ Present</span></td>
    </tr>
  `).join("");
}

// ─────────────────────────────────────────────
//  LOAD PAYMENTS
// ─────────────────────────────────────────────
async function loadPayments() {
  try {
    const snap = await getDocs(query(collection(db, "payments"), orderBy("paidAt", "desc")));
    const payments = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderPayments(payments);
  } catch (e) {
    showAdminMsg("Error loading payments: " + e.message);
  }
}

window.loadPayments = loadPayments;

function renderPayments(list) {
  const tbody = document.getElementById("pay-tbody");
  if (!tbody) return;
  if (list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:30px;color:rgba(0,0,0,0.3)">No payments yet</td></tr>';
    return;
  }
  tbody.innerHTML = list.map(p => {
    const date = p.paidAt?.toDate
      ? p.paidAt.toDate().toLocaleDateString("en-IN")
      : new Date(p.paidAt || Date.now()).toLocaleDateString("en-IN");
    return `
      <tr>
        <td>${date}</td>
        <td><strong>${p.name}</strong><br><span style="font-size:0.75rem;color:#666">${p.phone}</span></td>
        <td><span class="badge-course">${p.course}</span></td>
        <td><span class="badge-plan">${p.plan}</span></td>
        <td><strong style="color:#2d6a4f">₹${p.amount}</strong></td>
        <td><code style="font-size:0.72rem;color:#4d7a52">${p.transactionId}</code></td>
      </tr>`;
  }).join("");
}

// ─────────────────────────────────────────────
//  TAB SWITCHER
// ─────────────────────────────────────────────
window.switchAdminTab = function (tabId, el) {
  document.querySelectorAll(".tab-content").forEach(t => t.classList.remove("active"));
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
  document.getElementById(tabId).classList.add("active");
  el.classList.add("active");

  if (tabId === "tab-payments") loadPayments();
};

// ─────────────────────────────────────────────
//  EXPORT TO PDF  (html2pdf)
// ─────────────────────────────────────────────
window.exportToPDF = function (elementId, filename) {
  const element = document.getElementById(elementId);
  const actions = element.querySelectorAll(".table-actions");
  actions.forEach(a => (a.style.display = "none"));

  const opt = {
    margin:      10,
    filename:    filename + ".pdf",
    image:       { type: "jpeg", quality: 0.98 },
    html2canvas: { scale: 2 },
    jsPDF:       { unit: "mm", format: "a4", orientation: "landscape" }
  };

  html2pdf().set(opt).from(element).save().then(() => {
    actions.forEach(a => (a.style.display = "flex"));
  });
};

// ─────────────────────────────────────────────
//  DOM EVENT LISTENERS
// ─────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  // Auth
  document.getElementById("login-btn")?.addEventListener("click", () => window.adminLogin());
  document.getElementById("admin-pwd")?.addEventListener("keydown", e => {
    if (e.key === "Enter") window.adminLogin();
  });
  document.getElementById("logout-btn")?.addEventListener("click", () => window.adminLogout());

  // Stats PDF
  document.getElementById("export-stats-pdf")?.addEventListener("click", () =>
    window.exportToPDF("stats-row-container", "Dashboard_Stats")
  );

  // Tab switcher
  document.querySelectorAll(".tab-btn[data-tab]").forEach(btn => {
    btn.addEventListener("click", function () {
      window.switchAdminTab(this.dataset.tab, this);
    });
  });

  // Attendance tab buttons
  const dateInput = document.getElementById("filter-date");
  dateInput?.addEventListener("change", (e) => {
    loadAllAttendance(e.target.value || null);
  });
  
  document.getElementById("btn-filter-date")?.addEventListener("click", () => {
    loadAllAttendance(dateInput ? dateInput.value : null);
  });
  document.getElementById("btn-show-all-att")?.addEventListener("click", () => {
    if (dateInput) dateInput.value = "";
    loadAllAttendance(null);
  });
  document.getElementById("btn-today-att")?.addEventListener("click", loadTodayAttendance);
  document.getElementById("btn-export-att")?.addEventListener("click", () =>
    window.exportToPDF("tab-att", "Attendance_Records")
  );

  // Students tab buttons
  document.getElementById("btn-refresh-students")?.addEventListener("click", () => {
    document.getElementById("search-student").value = "";
    loadAllStudents();
  });
  document.getElementById("btn-export-students")?.addEventListener("click", () =>
    window.exportToPDF("tab-students", "Students_Data")
  );
  
  // Student Search
  document.getElementById("search-student")?.addEventListener("input", (e) => {
    const term = e.target.value.toLowerCase();
    if (!window._allStudents) return;
    const filtered = window._allStudents.filter(s => 
      s.name.toLowerCase().includes(term) || 
      s.username.toLowerCase().includes(term) || 
      s.phone.includes(term)
    );
    renderStudents(filtered);
  });

  // Payments tab buttons
  document.getElementById("btn-refresh-payments")?.addEventListener("click", loadPayments);
  document.getElementById("btn-export-payments")?.addEventListener("click", () =>
    window.exportToPDF("tab-payments", "Payments_Data")
  );

  // Modals Listeners
  document.getElementById("btn-close-progress-modal")?.addEventListener("click", () => {
    document.getElementById("progress-modal").style.display = "none";
  });
  document.getElementById("btn-close-course-modal")?.addEventListener("click", () => {
    document.getElementById("admin-course-modal").style.display = "none";
  });
  document.getElementById("progress-modal")?.addEventListener("click", function (e) {
    if (e.target === this) this.style.display = "none";
  });
  document.getElementById("admin-course-modal")?.addEventListener("click", function (e) {
    if (e.target === this) this.style.display = "none";
  });

  // Event delegation: Mark Attendance (students table)
  document.getElementById("students-tbody")?.addEventListener("click", e => {
    const btn = e.target.closest(".btn-progress");
    if (btn) {
      if (btn.dataset.action === "mark-att") {
        window.adminMarkAttendance(btn.dataset.username, btn.dataset.name, btn.dataset.course, btn.dataset.type);
      } else if (btn.dataset.action === "manage-progress") {
        window.openProgressModal(btn.dataset.username, btn.dataset.name);
      }
    }
  });

  // Event delegation: Level boxes (progress grid)
  document.getElementById("progress-grid")?.addEventListener("click", e => {
    const box = e.target.closest(".level-box");
    if (box) window.openAdminCourseDetail(Number(box.dataset.idx));
  });

  // Event delegation: Course items (admin course modal)
  document.getElementById("ac-list")?.addEventListener("click", e => {
    const item = e.target.closest(".ac-item");
    if (item) window.adminToggleCourse(Number(item.dataset.idx));
  });

});