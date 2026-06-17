// app.js - Advanced Controller, Chart Renderers, and Sandbox Sandbox Logic

// Global state variables
let gradeDistChart = null;
let deptGpaChart = null;
let attendanceGpaChart = null;
let modalPerformanceChart = null;

// Pagination variables
let currentPage = 1;
const recordsPerPage = 10;
let totalFilteredRecords = 0;

// Current state filters
let searchFilter = '';
let deptFilter = '';
let semesterFilter = '';

// SQL Console state
let queryHistory = JSON.parse(localStorage.getItem('sql_query_history')) || [];
let lastQueryResult = null;

// Initialize application on DOM ready
document.addEventListener('DOMContentLoaded', async () => {
  // 1. Init Theme
  initTheme();

  // 2. Init Database
  try {
    await window.db.init();
  } catch (err) {
    showToast('Failed to initialize database.', 'error');
    console.error(err);
  }

  // 3. Initialize elements & event listeners
  initNavigation();
  initDashboardFilters();
  initSqlPlayground();
  initDataManager();
  initDatabaseReset();
  
  // 4. Initialize Authentication & Session Check
  initAuth();
  
  // Create icons
  lucide.createIcons();
});

/* ==========================================================================
   AUTHENTICATION & SESSION CONTROLLER
   ========================================================================== */
function initAuth() {
  const flipper = document.getElementById('auth-card-flipper');
  const goToSignup = document.getElementById('go-to-signup');
  const goToLogin = document.getElementById('go-to-login');
  
  const loginForm = document.getElementById('login-form');
  const signupForm = document.getElementById('signup-form');
  const logoutBtn = document.getElementById('btn-logout');
  
  // Card flip toggle listeners
  if (goToSignup && flipper) {
    goToSignup.addEventListener('click', () => {
      flipper.classList.add('flipped');
    });
  }
  
  if (goToLogin && flipper) {
    goToLogin.addEventListener('click', () => {
      flipper.classList.remove('flipped');
    });
  }
  
  // Handle Login form submit
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value.trim();
      const password = document.getElementById('login-password').value;
      
      // Admin check
      if (email === 'admin@apex.edu' && password === 'admin') {
        const adminUser = {
          name: 'Registrar Office',
          email: 'admin@apex.edu',
          role: 'Administrator',
          isAdmin: true
        };
        handleLoginSuccess(adminUser);
        return;
      }
      
      // Custom user check
      const registeredUsers = JSON.parse(localStorage.getItem('apex_registered_users')) || [];
      const matchedUser = registeredUsers.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
      
      if (matchedUser) {
        handleLoginSuccess({
          name: matchedUser.name,
          email: matchedUser.email,
          department: matchedUser.department,
          semester: matchedUser.semester,
          role: `${matchedUser.department} Student`,
          isAdmin: false
        });
      } else {
        showToast('Invalid email or password.', 'error');
      }
    });
  }
  
  // Handle Signup form submit
  if (signupForm) {
    signupForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('signup-name').value.trim();
      const email = document.getElementById('signup-email').value.trim();
      const password = document.getElementById('signup-password').value;
      const department = document.getElementById('signup-dept').value;
      const semester = parseInt(document.getElementById('signup-semester').value);
      
      if (email.toLowerCase() === 'admin@apex.edu') {
        showToast('Email is reserved.', 'error');
        return;
      }
      
      const registeredUsers = JSON.parse(localStorage.getItem('apex_registered_users')) || [];
      const emailExists = registeredUsers.some(u => u.email.toLowerCase() === email.toLowerCase());
      
      if (emailExists) {
        showToast('Email already registered.', 'error');
        return;
      }
      
      const newUser = { name, email, password, department, semester };
      registeredUsers.push(newUser);
      localStorage.setItem('apex_registered_users', JSON.stringify(registeredUsers));
      
      const sessionUser = {
        name: newUser.name,
        email: newUser.email,
        department: newUser.department,
        semester: newUser.semester,
        role: `${newUser.department} Student`,
        isAdmin: false
      };
      
      showToast('Registration successful!', 'success');
      handleLoginSuccess(sessionUser);
    });
  }
  
  // Handle Logout button
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      localStorage.removeItem('apex_auth_session');
      showAuthHideDashboard();
      showToast('Successfully logged out.', 'info');
    });
  }
  
  // Check active session on load
  checkSessionOnLoad();
}

function checkSessionOnLoad() {
  const activeSession = localStorage.getItem('apex_auth_session');
  if (activeSession) {
    try {
      const user = JSON.parse(activeSession);
      applyUserSession(user);
      hideAuthShowDashboard(false); // don't show success toast again on refresh
    } catch (err) {
      console.error('Session loading error:', err);
      showAuthHideDashboard();
    }
  } else {
    showAuthHideDashboard();
  }
}

function handleLoginSuccess(user) {
  localStorage.setItem('apex_auth_session', JSON.stringify(user));
  applyUserSession(user);
  hideAuthShowDashboard(true);
}

function applyUserSession(user) {
  // Update sidebar user details
  const nameEl = document.getElementById('sidebar-user-name');
  const roleEl = document.getElementById('sidebar-user-role');
  const avatarEl = document.getElementById('sidebar-user-avatar');
  
  if (nameEl) nameEl.textContent = user.name;
  if (roleEl) roleEl.textContent = user.role;
  
  if (avatarEl) {
    if (user.isAdmin) {
      avatarEl.innerHTML = `<i data-lucide="shield-check" style="color: var(--color-primary-light); width: 20px; height: 20px;"></i>`;
    } else {
      const seed = encodeURIComponent(user.name);
      avatarEl.innerHTML = `<img src="https://api.dicebear.com/7.x/adventurer/svg?seed=${seed}" style="width: 100%; height: 100%; object-fit: cover;" alt="avatar">`;
    }
    lucide.createIcons();
  }
  
  // Pre-set dashboard filters for students
  if (!user.isAdmin && user.department) {
    const deptSelect = document.getElementById('filter-dept');
    const semSelect = document.getElementById('filter-semester');
    
    if (deptSelect) {
      deptSelect.value = user.department;
      deptFilter = user.department;
    }
    if (semSelect && user.semester) {
      semSelect.value = user.semester.toString();
      semesterFilter = user.semester.toString();
    }
  } else {
    // Reset admin filters to defaults
    const deptSelect = document.getElementById('filter-dept');
    const semSelect = document.getElementById('filter-semester');
    if (deptSelect) {
      deptSelect.value = '';
      deptFilter = '';
    }
    if (semSelect) {
      semSelect.value = '';
      semesterFilter = '';
    }
  }
}

function hideAuthShowDashboard(showWelcomeToast = false) {
  const authGateway = document.getElementById('auth-gateway');
  const appContainer = document.querySelector('.app-container');
  
  if (authGateway) authGateway.classList.add('hidden');
  if (appContainer) appContainer.classList.remove('hidden');
  
  // Use a slight timeout to let the browser resolve layout coordinates for the newly revealed app-container,
  // preventing Chart.js from rendering with 0-height or collapsed scaling.
  setTimeout(() => {
    refreshDashboard();
    renderSchemaViewer();
    renderQueryHistory();
  }, 100);
  
  if (showWelcomeToast) {
    const activeSession = JSON.parse(localStorage.getItem('apex_auth_session'));
    showToast(`Welcome back, ${activeSession.name}!`, 'success');
  }
}

function showAuthHideDashboard() {
  const authGateway = document.getElementById('auth-gateway');
  const appContainer = document.querySelector('.app-container');
  
  if (authGateway) authGateway.classList.remove('hidden');
  if (appContainer) appContainer.classList.add('hidden');
  
  // Clear forms
  const loginForm = document.getElementById('login-form');
  const signupForm = document.getElementById('signup-form');
  if (loginForm) loginForm.reset();
  if (signupForm) signupForm.reset();
  
  const flipper = document.getElementById('auth-card-flipper');
  if (flipper) flipper.classList.remove('flipped');
}

/* ==========================================================================
   THEME MANAGER
   ========================================================================== */
function initTheme() {
  const themeSelector = document.getElementById('theme-selector');
  const savedTheme = localStorage.getItem('app_theme') || 'cyberpunk';
  
  // Apply saved theme
  applyTheme(savedTheme);
  themeSelector.value = savedTheme;
  
  themeSelector.addEventListener('change', (e) => {
    const selected = e.target.value;
    applyTheme(selected);
    localStorage.setItem('app_theme', selected);
    showToast(`Theme switched to ${selected.toUpperCase()}`, 'info');
  });
}

function applyTheme(theme) {
  // Clear other theme classes
  document.body.classList.remove('theme-cyberpunk', 'theme-sunset', 'theme-emerald', 'theme-aurora');
  document.body.classList.add(`theme-${theme}`);
}

/* ==========================================================================
   TOAST NOTIFICATION SYSTEM
   ========================================================================== */
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  let iconName = 'info';
  if (type === 'success') iconName = 'check-circle-2';
  if (type === 'error') iconName = 'alert-triangle';
  if (type === 'warning') iconName = 'alert-circle';
  
  toast.innerHTML = `
    <i data-lucide="${iconName}"></i>
    <span>${message}</span>
  `;
  
  container.appendChild(toast);
  lucide.createIcons({ attrs: { class: 'toast-icon' } });
  
  // Slide out and remove
  setTimeout(() => {
    toast.style.animation = 'slideInRight var(--transition-fast) reverse forwards';
    setTimeout(() => {
      toast.remove();
    }, 200);
  }, 3500);
}

/* ==========================================================================
   NAVIGATION / TABS
   ========================================================================== */
function initNavigation() {
  const navItems = document.querySelectorAll('.nav-item');
  const headings = {
    'dashboard': { title: 'Academic Performance Dashboard', sub: 'Analyze student results, evaluate analytics, and perform custom SQL queries.' },
    'sql-playground': { title: 'Relational SQL playground', sub: 'Run live SELECT queries against local relational student tables.' },
    'data-manager': { title: 'Database Administrator Tools', sub: 'Directly manage tables and inspect generated SQL transaction logs.' }
  };

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const tabId = item.getAttribute('data-tab');
      
      // Update nav active class
      navItems.forEach(n => n.classList.remove('active'));
      item.classList.add('active');
      
      // Update headings
      document.getElementById('page-heading').innerText = headings[tabId].title;
      document.getElementById('page-subheading').innerText = headings[tabId].sub;
      
      // Switch active tab content
      document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
      });
      document.getElementById(`tab-${tabId}`).classList.add('active');
      
      // Special actions on tab loading
      if (tabId === 'dashboard') {
        refreshDashboard();
      } else if (tabId === 'sql-playground') {
        renderSchemaViewer();
        renderQueryHistory();
      }
    });
  });
}

/* ==========================================================================
   TAB 1: INTERACTIVE DASHBOARD & FILTERS
   ========================================================================== */
function initDashboardFilters() {
  const searchInput = document.getElementById('search-student');
  const deptSelect = document.getElementById('filter-dept');
  const semSelect = document.getElementById('filter-semester');
  
  searchInput.addEventListener('input', (e) => {
    searchFilter = e.target.value.trim();
    currentPage = 1;
    refreshDashboard();
  });
  
  deptSelect.addEventListener('change', (e) => {
    deptFilter = e.target.value;
    currentPage = 1;
    refreshDashboard();
  });
  
  semSelect.addEventListener('change', (e) => {
    semesterFilter = e.target.value;
    currentPage = 1;
    refreshDashboard();
  });
  
  // Pagination
  document.getElementById('btn-prev-page').addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage--;
      refreshDashboard();
    }
  });
  
  document.getElementById('btn-next-page').addEventListener('click', () => {
    const totalPages = Math.ceil(totalFilteredRecords / recordsPerPage);
    if (currentPage < totalPages) {
      currentPage++;
      refreshDashboard();
    }
  });
}

// Re-fetches database information and redraws widgets, tables, and charts
function refreshDashboard() {
  // Build query WHERE filters dynamically
  let whereClauses = [];
  let params = [];
  
  if (searchFilter) {
    if (!isNaN(searchFilter)) {
      whereClauses.push("s.id = ?");
      params.push(parseInt(searchFilter));
    } else {
      whereClauses.push("s.name LIKE ?");
      params.push(`%${searchFilter}%`);
    }
  }
  
  if (deptFilter) {
    whereClauses.push("s.department = ?");
    params.push(deptFilter);
  }
  
  if (semesterFilter) {
    whereClauses.push("s.semester = ?");
    params.push(parseInt(semesterFilter));
  }
  
  const whereStr = whereClauses.length > 0 ? "WHERE " + whereClauses.join(" AND ") : "";
  
  // Update Overview Metrics
  updateKpis(whereStr, params);
  
  // Update Analytics Charts
  updateCharts(whereStr, params);
  
  // Update Student Table Results
  updateStudentTable(whereStr, params);
}

// Executes SQL queries to compute dashboard metrics
function updateKpis(whereStr, params) {
  try {
    // 1. Total Students
    const totalQuery = `SELECT COUNT(DISTINCT s.id) AS cnt FROM students s ${whereStr}`;
    const totalResult = window.db.query(totalQuery, params);
    const totalVal = totalResult[0] ? totalResult[0].cnt : 0;
    document.getElementById('kpi-total-students').innerText = totalVal;
    
    // 2. Average GPA
    const gpaQuery = `
      SELECT ROUND(AVG(r.gpa), 2) AS avg_gpa 
      FROM students s 
      JOIN results r ON s.id = r.student_id 
      ${whereStr}
    `;
    const gpaResult = window.db.query(gpaQuery, params);
    const avgGpaVal = gpaResult[0] && gpaResult[0].avg_gpa ? gpaResult[0].avg_gpa : '0.00';
    document.getElementById('kpi-avg-gpa').innerText = parseFloat(avgGpaVal).toFixed(2);
    
    // 3. Passing Rate (marks >= 50 in results)
    const passQuery = `
      SELECT 
        COUNT(CASE WHEN r.marks >= 50 THEN 1 END) AS passes,
        COUNT(*) AS total_records
      FROM students s
      JOIN results r ON s.id = r.student_id
      ${whereStr}
    `;
    const passResult = window.db.query(passQuery, params);
    let passRateText = '0%';
    if (passResult[0] && passResult[0].total_records > 0) {
      const rate = (passResult[0].passes / passResult[0].total_records) * 100;
      passRateText = `${Math.round(rate)}%`;
    }
    document.getElementById('kpi-passing-rate').innerText = passRateText;
    
    // 4. Attendance Averages
    const attendanceQuery = `
      SELECT 
        SUM(a.classes_attended) AS total_att,
        SUM(a.total_classes) AS total_req
      FROM students s
      JOIN attendance a ON s.id = a.student_id
      ${whereStr}
    `;
    const attendanceResult = window.db.query(attendanceQuery, params);
    let attText = '0%';
    if (attendanceResult[0] && attendanceResult[0].total_req > 0) {
      const rate = (attendanceResult[0].total_att / attendanceResult[0].total_req) * 100;
      attText = `${rate.toFixed(1)}%`;
    }
    document.getElementById('kpi-avg-attendance').innerText = attText;
  } catch (err) {
    console.error("KPI calculations error:", err);
  }
}

// Render dynamic charts using Chart.js based on SQL queries
function updateCharts(whereStr, params) {
  try {
    // 1. Grade Distribution Chart (A, B, C, D, F counts)
    const gradeQuery = `
      SELECT r.grade, COUNT(*) AS cnt 
      FROM students s 
      JOIN results r ON s.id = r.student_id 
      ${whereStr} 
      GROUP BY r.grade 
      ORDER BY r.grade
    `;
    const gradeData = window.db.query(gradeQuery, params);
    
    const grades = ['A', 'B', 'C', 'D', 'F'];
    const counts = [0, 0, 0, 0, 0];
    
    gradeData.forEach(item => {
      const idx = grades.indexOf(item.grade);
      if (idx !== -1) counts[idx] = item.cnt;
    });
    
    renderGradeChart(grades, counts);
    
    // 2. Department GPA Averages Chart
    const deptQuery = `
      SELECT s.department, ROUND(AVG(r.gpa), 2) AS avg_gpa 
      FROM students s 
      JOIN results r ON s.id = r.student_id 
      ${whereStr} 
      GROUP BY s.department
    `;
    const deptData = window.db.query(deptQuery, params);
    
    const departments = deptData.map(item => item.department);
    const gpas = deptData.map(item => item.avg_gpa);
    
    renderDeptGpaChart(departments, gpas);
    
    // 3. Attendance vs GPA Scatter Plot Chart
    const scatterQuery = `
      SELECT s.name, 
             AVG(r.gpa) AS gpa, 
             SUM(a.classes_attended) * 100.0 / SUM(a.total_classes) AS attendance_rate 
      FROM students s 
      JOIN results r ON s.id = r.student_id 
      JOIN attendance a ON s.id = a.student_id AND r.course_code = a.course_code 
      ${whereStr} 
      GROUP BY s.id, s.name
    `;
    const scatterData = window.db.query(scatterQuery, params);
    const coordinates = scatterData.map(item => ({
      x: parseFloat(item.attendance_rate),
      y: parseFloat(item.gpa),
      name: item.name
    }));
    renderScatterChart(coordinates);
  } catch (err) {
    console.error("Charts load error:", err);
  }
}

function renderGradeChart(labels, dataset) {
  const ctx = document.getElementById('chart-grade-dist').getContext('2d');
  
  if (gradeDistChart) {
    gradeDistChart.destroy();
  }
  
  gradeDistChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: 'Grades Secured',
        data: dataset,
        backgroundColor: 'rgba(99, 102, 241, 0.55)',
        borderColor: '#818cf8',
        borderWidth: 2,
        borderRadius: 6,
        hoverBackgroundColor: 'rgba(99, 102, 241, 0.85)'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        y: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#94a3b8', font: { family: 'Plus Jakarta Sans' } }
        },
        x: {
          grid: { display: false },
          ticks: { color: '#94a3b8', font: { family: 'Plus Jakarta Sans' } }
        }
      }
    }
  });
}

function renderDeptGpaChart(labels, dataset) {
  const ctx = document.getElementById('chart-dept-gpa').getContext('2d');
  
  if (deptGpaChart) {
    deptGpaChart.destroy();
  }
  
  const colors = [
    'rgba(99, 102, 241, 0.65)',  // Indigo
    'rgba(6, 182, 212, 0.65)',   // Cyan
    'rgba(16, 185, 129, 0.65)',  // Emerald
    'rgba(245, 158, 11, 0.65)'   // Amber
  ];
  
  const borderColors = ['#818cf8', '#22d3ee', '#34d399', '#fbbf24'];

  deptGpaChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [{
        data: dataset,
        backgroundColor: colors.slice(0, labels.length),
        borderColor: borderColors.slice(0, labels.length),
        borderWidth: 1.5,
        hoverOffset: 12
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: '#94a3b8',
            font: { family: 'Plus Jakarta Sans', size: 11 },
            boxWidth: 12,
            padding: 15
          }
        }
      },
      cutout: '68%'
    }
  });
}

function renderScatterChart(dataset) {
  const ctx = document.getElementById('chart-attendance-gpa-correlation').getContext('2d');
  
  if (attendanceGpaChart) {
    attendanceGpaChart.destroy();
  }
  
  attendanceGpaChart = new Chart(ctx, {
    type: 'scatter',
    data: {
      datasets: [{
        label: 'Students Correlation',
        data: dataset,
        backgroundColor: 'rgba(6, 182, 212, 0.6)',
        borderColor: '#06b6d4',
        borderWidth: 1.5,
        pointRadius: 6,
        pointHoverRadius: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        tooltip: {
          callbacks: {
            label: function(context) {
              const student = context.raw;
              return `${student.name} - Attendance: ${student.x.toFixed(1)}%, GPA: ${student.y.toFixed(2)}`;
            }
          }
        },
        legend: { display: false }
      },
      scales: {
        x: {
          title: { display: true, text: 'Attendance Rate (%)', color: '#94a3b8' },
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#94a3b8' }
        },
        y: {
          title: { display: true, text: 'Overall GPA', color: '#94a3b8' },
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#94a3b8' },
          min: 0,
          max: 4.0
        }
      }
    }
  });
}

// Populates student table with pagination support
function updateStudentTable(whereStr, params) {
  try {
    // 1. Get total filtered count
    const countQuery = `SELECT COUNT(DISTINCT s.id) AS cnt FROM students s ${whereStr}`;
    const countRes = window.db.query(countQuery, params);
    totalFilteredRecords = countRes[0] ? countRes[0].cnt : 0;
    
    // Calculate page counts
    const totalPages = Math.ceil(totalFilteredRecords / recordsPerPage);
    if (currentPage > totalPages && totalPages > 0) {
      currentPage = totalPages;
    }
    
    const offset = (currentPage - 1) * recordsPerPage;
    
    // 2. Fetch page results
    const tableQuery = `
      SELECT s.id, s.name, s.email, s.department, s.semester, s.avatar,
             ROUND(AVG(r.marks), 1) AS avg_marks,
             ROUND(AVG(r.gpa), 2) AS avg_gpa
      FROM students s
      JOIN results r ON s.id = r.student_id
      ${whereStr}
      GROUP BY s.id, s.name, s.email, s.department, s.semester, s.avatar
      ORDER BY s.id ASC
      LIMIT ${recordsPerPage} OFFSET ${offset}
    `;
    
    const students = window.db.query(tableQuery, params);
    const tbody = document.getElementById('student-table-body');
    tbody.innerHTML = '';
    
    if (students.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; color: var(--text-muted); padding: 3rem 0;">
            <i data-lucide="inbox" style="display: block; margin: 0 auto 1rem auto; width: 32px; height: 32px; opacity: 0.5;"></i>
            No student records found matching filters.
          </td>
        </tr>
      `;
      document.getElementById('page-indicator').innerText = 'Showing 0 records';
      document.getElementById('btn-prev-page').disabled = true;
      document.getElementById('btn-next-page').disabled = true;
      lucide.createIcons();
      return;
    }
    
    students.forEach(s => {
      const gpaBadgeClass = s.avg_gpa >= 3.5 ? 'badge-gpa-high' : (s.avg_gpa < 2.0 ? 'badge-gpa-low' : 'badge-gpa');
      
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>#${s.id}</strong></td>
        <td>
          <div class="student-info-cell">
            <img class="student-avatar" src="${s.avatar}" alt="${s.name}" onerror="this.src='https://api.dicebear.com/7.x/adventurer/svg?seed=placeholder'">
            <div>
              <div class="student-name-text">${s.name}</div>
              <div class="student-email-text">${s.email}</div>
            </div>
          </div>
        </td>
        <td><span class="badge department-badge">${s.department}</span></td>
        <td>Sem ${s.semester}</td>
        <td>${s.avg_marks}%</td>
        <td><span class="badge ${gpaBadgeClass}">${parseFloat(s.avg_gpa).toFixed(2)}</span></td>
        <td>
          <button class="btn btn-secondary btn-view-report" data-id="${s.id}" style="padding: 0.4rem 0.8rem; font-size: 0.8rem;">
            <i data-lucide="file-text" style="width: 14px; height: 14px;"></i> Report Card
          </button>
        </td>
      `;
      tbody.appendChild(tr);
    });
    
    // Update pagination labels
    const startRange = offset + 1;
    const endRange = Math.min(offset + recordsPerPage, totalFilteredRecords);
    document.getElementById('page-indicator').innerText = `Showing ${startRange}-${endRange} of ${totalFilteredRecords} records`;
    
    // Enable/disable page button controllers
    document.getElementById('btn-prev-page').disabled = (currentPage === 1);
    document.getElementById('btn-next-page').disabled = (currentPage === totalPages || totalPages === 0);
    
    // Add report card click triggers
    document.querySelectorAll('.btn-view-report').forEach(btn => {
      btn.addEventListener('click', () => {
        const studentId = btn.getAttribute('data-id');
        openReportCardModal(studentId);
      });
    });
    
    lucide.createIcons();
  } catch (err) {
    console.error("Student table load error:", err);
  }
}

/* ==========================================================================
   STUDENT DETAIL INTERACTIVE REPORT CARD & SANDBOX
   ========================================================================== */
function openReportCardModal(studentId) {
  try {
    const studentRes = window.db.query('SELECT * FROM students WHERE id = ?', [parseInt(studentId)]);
    const student = studentRes[0];
    
    if (!student) {
      showToast('Student record not found.', 'error');
      return;
    }
    
    // Results query
    const resultsQuery = `
      SELECT r.course_code, c.course_name, c.credits, c.instructor, 
             r.marks, r.grade, r.gpa, a.classes_attended, a.total_classes 
      FROM results r 
      JOIN courses c ON r.course_code = c.course_code 
      JOIN attendance a ON r.student_id = a.student_id AND r.course_code = a.course_code 
      WHERE r.student_id = ?
    `;
    const results = window.db.query(resultsQuery, [parseInt(studentId)]);
    
    // Deep clone results to manipulate inside the sandbox
    let sandboxResults = JSON.parse(JSON.stringify(results));
    
    // Build Modal Layout
    const container = document.getElementById('modal-report-card-content');
    
    container.innerHTML = `
      <div class="profile-header-block">
        <img class="profile-avatar-big" src="${student.avatar}" alt="${student.name}">
        <div style="flex-grow: 1;">
          <h2 style="color: var(--text-primary);">${student.name}</h2>
          <p class="dept-info">
            <i data-lucide="graduation-cap" style="width:16px; height:16px;"></i> ${student.department} 
            &bull; Semester ${student.semester}
          </p>
          
          <!-- Badges achievement row -->
          <div class="badges-container" id="modal-badges-container">
            <!-- Populated programmatically -->
          </div>

          <div class="profile-meta-grid">
            <div class="profile-meta-item">
              <span>Student ID</span>
              <strong>#${student.id}</strong>
            </div>
            <div class="profile-meta-item">
              <span>Primary Email</span>
              <strong>${student.email}</strong>
            </div>
            <div class="profile-meta-item">
              <span>Academic Cohort</span>
              <strong>Year ${Math.ceil(student.semester / 2)}, Cohort ${(student.id % 2 === 0) ? 'A' : 'B'}</strong>
            </div>
          </div>
        </div>
      </div>
      
      <div class="report-card-grid">
        <!-- Left details: Table -->
        <div>
          <h3 class="report-table-title"><i data-lucide="award"></i> Academic Performance Record</h3>
          <div class="table-wrapper" style="border: 1px solid var(--border-color); border-radius: var(--radius-md); overflow-x: auto; margin-bottom: 1.5rem;">
            <table class="result-table" style="background: rgba(0, 0, 0, 0.15);">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Course Title</th>
                  <th>Credits</th>
                  <th>Instructor</th>
                  <th>Marks</th>
                  <th>Grade</th>
                  <th>GPA</th>
                  <th>Attendance</th>
                </tr>
              </thead>
              <tbody id="modal-grades-tbody">
                <!-- Populated dynamically -->
              </tbody>
            </table>
          </div>
          
          <div id="modal-attendance-alerts">
            <!-- Attendance Alerts pop up here -->
          </div>
          
          <!-- Performance Comparison Chart -->
          <div style="margin-top: 1.5rem; background: rgba(255, 255, 255, 0.01); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 1.25rem 1.5rem;">
            <h3 class="report-table-title" style="margin-bottom: 0.5rem; font-size: 0.9rem; display: flex; align-items: center; gap: 0.35rem;"><i data-lucide="bar-chart-2"></i> Performance Benchmarked Against Class Avg</h3>
            <div style="position: relative; height: 160px; width: 100%;">
              <canvas id="modal-performance-chart"></canvas>
            </div>
          </div>
        </div>
        
        <!-- Right details: Metrics & printable features & Simulator sliders -->
        <div style="display: flex; flex-direction: column; gap: 1rem;">
          <h3 class="report-table-title"><i data-lucide="activity"></i> GPA Analytics & Simulator</h3>
          
          <div class="gauge-box">
            <div class="gauge-svg-container">
              <svg>
                <defs>
                  <linearGradient id="gauge-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="var(--color-primary)" />
                    <stop offset="100%" stop-color="var(--color-secondary)" />
                  </linearGradient>
                </defs>
                <circle class="gauge-track" cx="70" cy="70" r="60" />
                <circle class="gauge-fill" id="modal-gpa-gauge" cx="70" cy="70" r="60" />
              </svg>
              <div class="gauge-center-text">
                <div class="gauge-center-value" id="modal-gpa-text">0.00</div>
                <div class="gauge-center-label">GPA</div>
              </div>
            </div>
            
            <div style="margin-top: 1.25rem; text-align: center; width: 100%;">
              <p style="font-size: 0.825rem; color: var(--text-secondary);">
                Score Avg: <strong style="color: var(--text-primary);" id="modal-avg-marks-text">0.0%</strong>
              </p>
              <p style="font-size: 0.825rem; color: var(--text-secondary); margin-top: 0.15rem;">
                Attendance Avg: <strong style="color: var(--text-primary);" id="modal-avg-att-text">0.0%</strong>
              </p>
            </div>
          </div>
          
          <!-- Interactive Simulator Sliders -->
          <div class="simulator-container">
            <div class="simulator-title">
              <i data-lucide="sliders-horizontal" style="width: 14px; height: 14px;"></i> Interactive Sandbox Simulator
            </div>
            <div id="simulator-sliders-list" style="display: flex; flex-direction: column; gap: 0.75rem;">
              <!-- Sliders will populate here -->
            </div>
          </div>

          <!-- AI Advising box -->
          <div class="ai-advisor-box">
            <div class="ai-advisor-header">
              <i data-lucide="sparkles" style="width:14px; height:14px;"></i> AI Academic Advisor Recommendation
            </div>
            <div class="ai-advisor-text" id="modal-ai-advice-text">
              Analyzing grades...
            </div>
          </div>
          
          <button class="btn btn-primary" id="btn-print-report" style="width: 100%; margin-top: 0.5rem;">
            <i data-lucide="printer"></i> Print / Save Report Card
          </button>
          
          <button class="btn btn-secondary" id="btn-modal-close" style="width: 100%;">
            Close Report Card
          </button>
        </div>
      </div>
    `;
    
    // Activate modal views
    const backdrop = document.getElementById('student-modal-backdrop');
    backdrop.classList.add('active');
    
    // Setup rendering elements & sliders
    renderSandboxView(sandboxResults);
    
    // Render the benchmark comparison chart
    initModalComparisonChart(sandboxResults);
    
    // Setup general event listeners
    document.getElementById('btn-print-report').addEventListener('click', () => {
      window.print();
    });
    
    document.getElementById('btn-modal-close').addEventListener('click', () => {
      closeReportCardModal();
    });
    
    lucide.createIcons();
  } catch (err) {
    console.error("Failed to load report card details:", err);
  }
}

// Renders the interactive grade sandbox details
function renderSandboxView(sandboxResults) {
  const gradesTbody = document.getElementById('modal-grades-tbody');
  const slidersList = document.getElementById('simulator-sliders-list');
  const alertContainer = document.getElementById('modal-attendance-alerts');
  
  gradesTbody.innerHTML = '';
  slidersList.innerHTML = '';
  alertContainer.innerHTML = '';
  
  let totalGpa = 0;
  let totalMarks = 0;
  let totalAttended = 0;
  let totalClasses = 0;
  
  const getGradeAndGpa = (marks) => {
    if (marks >= 90) return { grade: 'A', gpa: 4.0 };
    if (marks >= 80) return { grade: 'B', gpa: 3.0 };
    if (marks >= 70) return { grade: 'C', gpa: 2.0 };
    if (marks >= 60) return { grade: 'D', gpa: 1.0 };
    return { grade: 'F', gpa: 0.0 };
  };

  sandboxResults.forEach((row, idx) => {
    const attPct = ((row.classes_attended / row.total_classes) * 100).toFixed(0);
    const isDangerAtt = (row.classes_attended / row.total_classes) < 0.80;
    
    totalGpa += row.gpa;
    totalMarks += row.marks;
    totalAttended += row.classes_attended;
    totalClasses += row.total_classes;
    
    // 1. Append table row
    const tr = document.createElement('tr');
    tr.id = `modal-row-${row.course_code}`;
    tr.innerHTML = `
      <td><strong>${row.course_code}</strong></td>
      <td>${row.course_name}</td>
      <td>${row.credits}</td>
      <td>${row.instructor}</td>
      <td><strong class="row-marks">${row.marks}%</strong></td>
      <td><span class="badge row-grade ${row.grade === 'A' ? 'badge-gpa-high' : (row.grade === 'F' ? 'badge-gpa-low' : 'badge-gpa')}">${row.grade}</span></td>
      <td class="row-gpa">${row.gpa.toFixed(1)}</td>
      <td style="${isDangerAtt ? 'color: var(--color-danger); font-weight: 600;' : ''}">
        ${row.classes_attended}/${row.total_classes} (${attPct}%)
      </td>
    `;
    gradesTbody.appendChild(tr);
    
    // 2. Append Slider input
    const sliderRow = document.createElement('div');
    sliderRow.className = 'sim-row';
    sliderRow.innerHTML = `
      <label for="sim-input-${row.course_code}">${row.course_code}</label>
      <div class="sim-slider-wrapper">
        <input type="range" class="sim-slider" id="sim-input-${row.course_code}" min="0" max="100" value="${row.marks}">
        <span class="sim-val-badge" id="sim-badge-${row.course_code}">${row.marks}%</span>
      </div>
    `;
    slidersList.appendChild(sliderRow);
    
    // Add slider listener
    const slider = sliderRow.querySelector('.sim-slider');
    slider.addEventListener('input', (e) => {
      const val = parseInt(e.target.value);
      
      // Update badge label
      document.getElementById(`sim-badge-${row.course_code}`).innerText = `${val}%`;
      
      // Update in sandbox results data
      sandboxResults[idx].marks = val;
      const { grade, gpa } = getGradeAndGpa(val);
      sandboxResults[idx].grade = grade;
      sandboxResults[idx].gpa = gpa;
      
      // Update specific table row items
      const rowEl = document.getElementById(`modal-row-${row.course_code}`);
      rowEl.querySelector('.row-marks').innerText = `${val}%`;
      
      const gradeBadge = rowEl.querySelector('.row-grade');
      gradeBadge.className = `badge row-grade ${grade === 'A' ? 'badge-gpa-high' : (grade === 'F' ? 'badge-gpa-low' : 'badge-gpa')}`;
      gradeBadge.innerText = grade;
      
      rowEl.querySelector('.row-gpa').innerText = gpa.toFixed(1);
      
      // Update dashboard totals
      recomputeSandboxTotals(sandboxResults);
    });
    
    // 3. Append alerts
    if (isDangerAtt) {
      const alertBox = document.createElement('div');
      alertBox.className = 'critical-alert-box';
      alertBox.innerHTML = `
        <i data-lucide="alert-triangle"></i>
        <div>
          <strong>Low Attendance Alert (${row.course_code}):</strong> 
          Attendance is ${attPct}% which falls below the minimum required 80% threshold.
        </div>
      `;
      alertContainer.appendChild(alertBox);
    }
  });

  // Calculate overall aggregates initially
  recomputeSandboxTotals(sandboxResults);
}

// Recomputes averages, dials, badges and adviser texts for the grade simulator
function recomputeSandboxTotals(sandboxResults) {
  let totalGpa = 0;
  let totalMarks = 0;
  let totalAttended = 0;
  let totalClasses = 0;
  let hasFailures = false;
  let mathA = false;
  let perfectAtt = false;

  sandboxResults.forEach(row => {
    totalGpa += row.gpa;
    totalMarks += row.marks;
    totalAttended += row.classes_attended;
    totalClasses += row.total_classes;
    
    if (row.marks < 50) hasFailures = true;
    if ((row.course_code === 'CS101' || row.course_code === 'DS201') && row.marks >= 90) mathA = true;
    if (row.classes_attended === row.total_classes) perfectAtt = true;
  });

  const count = sandboxResults.length;
  const overallGpa = totalGpa / count;
  const overallMarks = totalMarks / count;
  const overallAttPct = (totalAttended / totalClasses) * 100;

  // Update text elements
  document.getElementById('modal-gpa-text').innerText = overallGpa.toFixed(2);
  document.getElementById('modal-avg-marks-text').innerText = `${overallMarks.toFixed(1)}%`;
  document.getElementById('modal-avg-att-text').innerText = `${overallAttPct.toFixed(1)}%`;

  // Rotate GPA circular dial gauge
  const fill = document.getElementById('modal-gpa-gauge');
  if (fill) {
    const circum = 2 * Math.PI * 60; // 377
    const offset = circum - (circum * (overallGpa / 4.0));
    fill.style.strokeDashoffset = offset;
  }

  // Update Academic Badges achievements
  const badgesContainer = document.getElementById('modal-badges-container');
  badgesContainer.innerHTML = '';
  
  if (overallGpa >= 3.8) {
    badgesContainer.innerHTML += `<span class="achievement-badge badge-deans-list"><i data-lucide="award"></i> Dean's List</span>`;
  }
  if (perfectAtt) {
    badgesContainer.innerHTML += `<span class="achievement-badge badge-perfect-att"><i data-lucide="check-square"></i> Perfect Attendance</span>`;
  }
  if (mathA) {
    badgesContainer.innerHTML += `<span class="achievement-badge badge-math-whiz"><i data-lucide="cpu"></i> Tech Pioneer</span>`;
  }
  if (overallGpa < 2.0 || hasFailures) {
    badgesContainer.innerHTML += `<span class="achievement-badge badge-academic-probation"><i data-lucide="shield-alert"></i> Academic Warning</span>`;
  }
  
  if (badgesContainer.innerHTML === '') {
    badgesContainer.innerHTML = `<span style="font-size:0.75rem; color:var(--text-muted);">No specialized academic badges unlocked.</span>`;
  }

  // Update AI advising recommendations
  const adviceText = document.getElementById('modal-ai-advice-text');
  let advice = '';

  if (overallGpa >= 3.8) {
    advice = "Exceptional academic standards. The student displays deep mastery of all courses. Recommended to apply for the university Honors Fellowship program, seek undergraduate research opportunities, or request accelerated advanced electives next semester.";
  } else if (overallGpa < 2.0 || hasFailures) {
    advice = "CRITICAL ADVISEMENT: Student academic standing is currently at risk. Weekly tutoring is highly recommended, alongside a mandatory course-load reduction next semester. Please schedule a face-to-face appointment with the counseling office.";
  } else if (mathA) {
    advice = "Advanced analytical competencies identified in core computer science courses. It is recommended to register for high-tier programming, machine learning, or algorithms courses next semester, and explore software design projects.";
  } else {
    advice = "Solid and consistent course outcomes. Recommended to increase class participation and implement focused revision sessions to raise overall average grades closer to the Dean's List requirements (GPA &ge; 3.8).";
  }
  
  adviceText.innerText = advice;
  
  // Redraw modal comparison chart dynamically during slides
  initModalComparisonChart(sandboxResults);
  lucide.createIcons();
}

function initModalComparisonChart(sandboxResults) {
  try {
    const ctx = document.getElementById('modal-performance-chart').getContext('2d');
    
    // Query class averages for all 5 subjects
    const avgQuery = `
      SELECT course_code, ROUND(AVG(marks), 1) AS avg_marks 
      FROM results 
      GROUP BY course_code
    `;
    const avgs = window.db.query(avgQuery);
    
    // Map average data by course_code
    const classAvgsMap = {};
    avgs.forEach(item => {
      classAvgsMap[item.course_code] = item.avg_marks;
    });
    
    const courseCodes = sandboxResults.map(r => r.course_code);
    const studentMarks = sandboxResults.map(r => r.marks);
    const classAverages = courseCodes.map(code => classAvgsMap[code] || 70);

    if (modalPerformanceChart) {
      modalPerformanceChart.destroy();
    }
    
    modalPerformanceChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: courseCodes,
        datasets: [
          {
            label: 'Student Marks',
            data: studentMarks,
            backgroundColor: 'rgba(99, 102, 241, 0.7)',
            borderColor: '#818cf8',
            borderWidth: 1.5,
            borderRadius: 4
          },
          {
            label: 'Class Average',
            data: classAverages,
            backgroundColor: 'rgba(6, 182, 212, 0.35)',
            borderColor: 'rgba(6, 182, 212, 0.7)',
            borderWidth: 1.5,
            borderRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: { color: '#94a3b8', font: { size: 10, family: 'Plus Jakarta Sans' } }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#94a3b8', font: { size: 9, family: 'Plus Jakarta Sans' } }
          },
          y: {
            grid: { color: 'rgba(255, 255, 255, 0.05)' },
            ticks: { color: '#94a3b8', font: { size: 9, family: 'Plus Jakarta Sans' } },
            min: 0,
            max: 100
          }
        }
      }
    });
  } catch (err) {
    console.error("Failed to render modal comparison chart:", err);
  }
}

function closeReportCardModal() {
  const backdrop = document.getElementById('student-modal-backdrop');
  backdrop.classList.remove('active');
}

// Close modal when clicking backdrop area
document.getElementById('student-modal-backdrop').addEventListener('click', (e) => {
  if (e.target === document.getElementById('student-modal-backdrop')) {
    closeReportCardModal();
  }
});

document.getElementById('btn-close-modal').addEventListener('click', closeReportCardModal);

/* ==========================================================================
   TAB 2: SQL PLAYGROUND & EXPORTERS
   ========================================================================== */
function initSqlPlayground() {
  const sqlInput = document.getElementById('sql-input');
  const runBtn = document.getElementById('btn-run-sql');
  const clearBtn = document.getElementById('btn-clear-sql');
  const presetsContainer = document.getElementById('presets-container');
  const clearHistoryBtn = document.getElementById('btn-clear-history');
  
  // Exporter buttons
  const exportCsvBtn = document.getElementById('btn-export-csv');
  const exportJsonBtn = document.getElementById('btn-export-json');

  // Initialize presets
  presetsContainer.innerHTML = '';
  window.db.presetQueries.forEach(pq => {
    const btn = document.createElement('button');
    btn.className = 'sql-preset-btn';
    btn.innerText = pq.name;
    btn.addEventListener('click', () => {
      sqlInput.value = pq.sql;
      runSqlQuery();
    });
    presetsContainer.appendChild(btn);
  });
  
  // Custom query run trigger
  runBtn.addEventListener('click', runSqlQuery);
  
  // Clear textarea
  clearBtn.addEventListener('click', () => {
    sqlInput.value = '';
    resetConsoleOutput();
  });

  // History cleaner
  clearHistoryBtn.addEventListener('click', () => {
    queryHistory = [];
    localStorage.removeItem('sql_query_history');
    renderQueryHistory();
    showToast('SQL Query History cleared.', 'info');
  });

  // CSV Exporter
  exportCsvBtn.addEventListener('click', () => {
    if (!lastQueryResult || lastQueryResult.length === 0) return;
    exportToCSV(lastQueryResult);
  });

  // JSON Exporter
  exportJsonBtn.addEventListener('click', () => {
    if (!lastQueryResult || lastQueryResult.length === 0) return;
    copyJSONToClipboard(lastQueryResult);
  });
}

// SQL Academy Accordion Toggles
window.toggleAcademyLesson = function(headerElement) {
  const content = headerElement.nextElementSibling;
  const chevron = headerElement.querySelector('[data-lucide="chevron-down"]');
  const allLessons = document.querySelectorAll('.lesson-content');
  
  // Collapse other contents
  allLessons.forEach(c => {
    if (c !== content) {
      c.style.display = 'none';
      const otherHeader = c.previousElementSibling;
      const otherChevron = otherHeader.querySelector('[data-lucide="chevron-down"]');
      if (otherChevron) otherChevron.style.transform = 'rotate(0deg)';
    }
  });

  // Toggle selected
  if (content.style.display === 'none') {
    content.style.display = 'block';
    chevron.style.transform = 'rotate(-180deg)';
  } else {
    content.style.display = 'none';
    chevron.style.transform = 'rotate(0deg)';
  }
};

// Copy and run Academy lesson queries
window.loadLessonQuery = function(codeElement) {
  const query = codeElement.innerText.trim();
  const sqlInput = document.getElementById('sql-input');
  sqlInput.value = query;
  runSqlQuery();
  showToast('SQL Academy query executed.', 'success');
};

// Resets terminal console layout
function resetConsoleOutput() {
  document.getElementById('console-placeholder').style.display = 'flex';
  document.getElementById('sql-table-output').style.display = 'none';
  document.getElementById('sql-export-group').style.display = 'none';
  
  const feedback = document.getElementById('console-feedback');
  feedback.innerText = '';
  feedback.className = 'sql-console-feedback';
  lastQueryResult = null;
}

// Evaluates and renders SQL query
function runSqlQuery() {
  const sqlInput = document.getElementById('sql-input');
  const queryText = sqlInput.value.trim();
  
  if (!queryText) {
    showToast('Please enter an SQL query first.', 'warning');
    return;
  }
  
  const placeholder = document.getElementById('console-placeholder');
  const tableOutput = document.getElementById('sql-table-output');
  const feedback = document.getElementById('console-feedback');
  const tableHead = document.getElementById('sql-output-thead');
  const tableBody = document.getElementById('sql-output-tbody');
  const exportGroup = document.getElementById('sql-export-group');
  
  // Performance timing
  const start = performance.now();
  
  try {
    const result = window.db.query(queryText);
    const end = performance.now();
    const duration = (end - start).toFixed(2);
    
    if (!result) {
      throw new Error("No data returned or query execution failed.");
    }
    
    placeholder.style.display = 'none';
    
    // Save to Query History array
    addQueryToHistory(queryText);

    // Save output globally for exports
    lastQueryResult = result;

    // If query returns a non-array response (e.g. status number for inserts/updates)
    if (!Array.isArray(result)) {
      tableOutput.style.display = 'none';
      exportGroup.style.display = 'none';
      feedback.className = 'sql-console-feedback success';
      feedback.innerText = `Success. Transaction completed in ${duration}ms.`;
      showToast('SQL command executed successfully.', 'success');
      return;
    }
    
    if (result.length === 0) {
      tableOutput.style.display = 'none';
      exportGroup.style.display = 'none';
      feedback.className = 'sql-console-feedback success';
      feedback.innerText = `Query returned 0 rows. (Time: ${duration}ms)`;
      return;
    }
    
    // Display tables & exports
    tableOutput.style.display = 'block';
    exportGroup.style.display = 'flex';
    feedback.className = 'sql-console-feedback success';
    feedback.innerText = `Query returned ${result.length} rows. (Time: ${duration}ms)`;
    
    // Clear and build headers
    tableHead.innerHTML = '';
    tableBody.innerHTML = '';
    
    const headers = Object.keys(result[0]);
    const trHead = document.createElement('tr');
    headers.forEach(h => {
      const th = document.createElement('th');
      th.innerText = h;
      trHead.appendChild(th);
    });
    tableHead.appendChild(trHead);
    
    // Build rows
    result.forEach(row => {
      const tr = document.createElement('tr');
      headers.forEach(h => {
        const td = document.createElement('td');
        let val = row[h];
        // Format float representations
        if (typeof val === 'number' && !Number.isInteger(val)) {
          val = val.toFixed(2);
        } else if (typeof val === 'object' && val !== null) {
          val = JSON.stringify(val);
        }
        td.innerText = val !== undefined ? val : 'NULL';
        tr.appendChild(td);
      });
      tableBody.appendChild(tr);
    });
  } catch (err) {
    const end = performance.now();
    const duration = (end - start).toFixed(2);
    
    placeholder.style.display = 'none';
    tableOutput.style.display = 'none';
    exportGroup.style.display = 'none';
    feedback.className = 'sql-console-feedback error';
    feedback.innerText = `SQL Error (Time: ${duration}ms): ${err.message}`;
    showToast('SQL Execution Error.', 'error');
    lastQueryResult = null;
  }
}

// Manages Query History additions
function addQueryToHistory(sql) {
  // Prevent duplicate consecutive entries
  if (queryHistory.length > 0 && queryHistory[0] === sql) return;
  
  // Add to start of array
  queryHistory.unshift(sql);
  
  // Cap at 10 items
  if (queryHistory.length > 10) {
    queryHistory.pop();
  }
  
  // Save to localStorage
  localStorage.setItem('sql_query_history', JSON.stringify(queryHistory));
  
  // Redraw
  renderQueryHistory();
}

// Renders visual items in History list
function renderQueryHistory() {
  const container = document.getElementById('sql-history-list');
  container.innerHTML = '';
  
  if (queryHistory.length === 0) {
    container.innerHTML = `<div style="font-size:0.75rem; color:var(--text-muted); text-align:center; padding:1.25rem 0;">No query history yet.</div>`;
    return;
  }
  
  queryHistory.forEach(sql => {
    const div = document.createElement('div');
    div.className = 'sql-history-item';
    div.innerText = sql;
    div.title = sql;
    div.addEventListener('click', () => {
      document.getElementById('sql-input').value = sql;
      runSqlQuery();
    });
    container.appendChild(div);
  });
}

// Renders visual representations of SQL schema
function renderSchemaViewer() {
  const schemaViewer = document.getElementById('schema-viewer');
  schemaViewer.innerHTML = '';
  
  const tables = [
    {
      name: 'students',
      columns: [
        { name: 'id', type: 'INT (PK)' },
        { name: 'name', type: 'STRING' },
        { name: 'email', type: 'STRING' },
        { name: 'department', type: 'STRING' },
        { name: 'semester', type: 'INT' },
        { name: 'avatar', type: 'STRING' }
      ]
    },
    {
      name: 'courses',
      columns: [
        { name: 'course_code', type: 'STRING (PK)' },
        { name: 'course_name', type: 'STRING' },
        { name: 'credits', type: 'INT' },
        { name: 'instructor', type: 'STRING' }
      ]
    },
    {
      name: 'results',
      columns: [
        { name: 'student_id', type: 'INT (FK)' },
        { name: 'course_code', type: 'STRING (FK)' },
        { name: 'marks', type: 'INT' },
        { name: 'grade', type: 'STRING' },
        { name: 'gpa', type: 'DECIMAL' }
      ]
    },
    {
      name: 'attendance',
      columns: [
        { name: 'student_id', type: 'INT (FK)' },
        { name: 'course_code', type: 'STRING (FK)' },
        { name: 'classes_attended', type: 'INT' },
        { name: 'total_classes', type: 'INT' }
      ]
    }
  ];
  
  tables.forEach(table => {
    const item = document.createElement('div');
    item.className = 'schema-table-item';
    
    let columnsHtml = '';
    table.columns.forEach(col => {
      columnsHtml += `
        <div class="schema-col">
          <span class="schema-col-name">${col.name}</span>
          <span class="schema-col-type">${col.type}</span>
        </div>
      `;
    });
    
    item.innerHTML = `
      <div class="schema-table-header" onclick="toggleSchemaColumns(this)">
        <span><i data-lucide="layout-grid" style="width:14px; height:14px; display:inline; vertical-align:middle; margin-right:6px;"></i> ${table.name}</span>
        <i data-lucide="chevron-down" style="width:14px; height:14px;"></i>
      </div>
      <div class="schema-columns" style="display: none;">
        ${columnsHtml}
      </div>
    `;
    schemaViewer.appendChild(item);
  });
  
  lucide.createIcons();
}

// Toggle column lists
window.toggleSchemaColumns = function(headerElement) {
  const columnsDiv = headerElement.nextElementSibling;
  const chevron = headerElement.querySelector('[data-lucide="chevron-down"]');
  
  if (columnsDiv.style.display === 'none') {
    columnsDiv.style.display = 'flex';
    chevron.style.transform = 'rotate(0deg)';
  } else {
    columnsDiv.style.display = 'none';
    chevron.style.transform = 'rotate(-90deg)';
  }
};

// Exports dataset rows to CSV
function exportToCSV(data) {
  if (data.length === 0) return;
  
  const headers = Object.keys(data[0]);
  let csvContent = "";
  
  // Row headers
  csvContent += headers.join(",") + "\r\n";
  
  // Rows content
  data.forEach(row => {
    let rowVals = headers.map(h => {
      let val = row[h];
      if (val === null || val === undefined) {
        val = '';
      } else if (typeof val === 'string') {
        // Escape quotes
        val = `"${val.replace(/"/g, '""')}"`;
      } else if (typeof val === 'object') {
        val = `"${JSON.stringify(val).replace(/"/g, '""')}"`;
      }
      return val;
    });
    csvContent += rowVals.join(",") + "\r\n";
  });
  
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `apex_query_results_${Date.now()}.csv`);
  document.body.appendChild(link);
  
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showToast('CSV Export triggered.', 'success');
}

// Copy query JSON to clipboard
function copyJSONToClipboard(data) {
  const jsonStr = JSON.stringify(data, null, 2);
  navigator.clipboard.writeText(jsonStr)
    .then(() => {
      showToast('JSON Copied to clipboard.', 'success');
    })
    .catch(err => {
      showToast('Failed to copy JSON.', 'error');
      console.error(err);
    });
}

/* ==========================================================================
   TAB 3: DATABASE MANAGER
   ========================================================================== */
function initDataManager() {
  const form = document.getElementById('add-student-form');
  const studentIdInput = document.getElementById('student-id-input');
  
  // Randomly suggest next available ID on startup
  const maxIdRes = window.db.query('SELECT MAX(id) AS max_id FROM students');
  const nextId = maxIdRes[0] && maxIdRes[0].max_id ? maxIdRes[0].max_id + 1 : 1041;
  studentIdInput.value = nextId;
  
  // Listen to input changes on form fields to generate live transaction SQL
  const inputs = form.querySelectorAll('.form-control, .score-input');
  inputs.forEach(input => {
    input.addEventListener('input', generateInsertSqlPreviews);
  });
  
  // Initial preview render
  generateInsertSqlPreviews();
  
  // Form submission
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    executeInsertionTransaction();
  });

  // 1. CSV Template Downloader
  document.getElementById('btn-download-csv-template').addEventListener('click', () => {
    const csvContent = "ID,Name,Email,Department,Semester,CS101,DS201,DBMS301,AI401,ENG102\r\n1045,Charles Babbage,charles.babbage@university.edu,Computer Science,1,85,90,80,75,95\r\n1046,Ada Lovelace,ada.lovelace@university.edu,Computer Science,1,99,98,95,96,90\r\n";
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "apex_student_roster_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('CSV Template downloaded.', 'success');
  });

  // 2. CSV File selector listener
  const csvFile = document.getElementById('csv-file-input');
  const csvFilename = document.getElementById('csv-filename');
  const importCsvBtn = document.getElementById('btn-import-csv');
  
  csvFile.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      csvFilename.innerText = file.name;
      importCsvBtn.disabled = false;
      showToast('CSV file loaded. Click Import Data to run transactions.', 'info');
    } else {
      csvFilename.innerText = 'No file selected';
      importCsvBtn.disabled = true;
    }
  });

  // 3. Import CSV logic
  importCsvBtn.addEventListener('click', () => {
    const file = csvFile.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(evt) {
      const text = evt.target.result;
      try {
        importCSVData(text);
      } catch (err) {
        showToast('CSV Parsing/Import Error: ' + err.message, 'error');
      }
    };
    reader.readAsText(file);
  });

  // 4. SQL Backup Dump Exporter
  document.getElementById('btn-export-backup').addEventListener('click', () => {
    try {
      exportDatabaseSqlDump();
    } catch (err) {
      showToast('Backup Export Error: ' + err.message, 'error');
    }
  });

  // 5. SQL Restore Trigger
  const restoreFile = document.getElementById('sql-restore-input');
  document.getElementById('btn-trigger-restore').addEventListener('click', () => {
    restoreFile.click();
  });

  restoreFile.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(evt) {
      const sqlText = evt.target.result;
      try {
        restoreDatabaseSqlDump(sqlText);
      } catch (err) {
        showToast('Restore Failed: ' + err.message, 'error');
      }
    };
    reader.readAsText(file);
    restoreFile.value = ''; // clear input
  });
}

// Generates live preview queries inside dashboard code widgets
function generateInsertSqlPreviews() {
  const id = document.getElementById('student-id-input').value || 'ID';
  const name = document.getElementById('student-name-input').value.replace(/'/g, "''") || 'Name';
  const email = document.getElementById('student-email-input').value || 'email@university.edu';
  const dept = document.getElementById('student-dept-input').value;
  const sem = document.getElementById('student-semester-input').value || 1;
  
  const avatar = `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(name || 'placeholder')}`;
  
  // Student Table Preview
  const studentSql = `INSERT INTO students VALUES (${id}, '${name}', '${email}', '${dept}', ${sem}, '${avatar}');`;
  document.getElementById('sql-preview-students').innerText = studentSql;
  
  // Results Previews
  const grades = [
    { code: 'CS101', val: document.getElementById('score-cs101').value || 0, credits: 3 },
    { code: 'DS201', val: document.getElementById('score-ds201').value || 0, credits: 4 },
    { code: 'DBMS301', val: document.getElementById('score-dbms301').value || 0, credits: 4 },
    { code: 'AI401', val: document.getElementById('score-ai401').value || 0, credits: 3 },
    { code: 'ENG102', val: document.getElementById('score-eng102').value || 0, credits: 2 }
  ];
  
  const getGradeAndGpa = (marks) => {
    if (marks >= 90) return { grade: 'A', gpa: 4.0 };
    if (marks >= 80) return { grade: 'B', gpa: 3.0 };
    if (marks >= 70) return { grade: 'C', gpa: 2.0 };
    if (marks >= 60) return { grade: 'D', gpa: 1.0 };
    return { grade: 'F', gpa: 0.0 };
  };
  
  let resultsSql = '';
  grades.forEach(g => {
    const marks = parseInt(g.val);
    const { grade, gpa } = getGradeAndGpa(marks);
    const totalClasses = g.credits * 15;
    const attended = Math.round(totalClasses * 0.9); // default 90% attendance
    
    resultsSql += `INSERT INTO results VALUES (${id}, '${g.code}', ${marks}, '${grade}', ${gpa.toFixed(1)});\n`;
    resultsSql += `INSERT INTO attendance VALUES (${id}, '${g.code}', ${attended}, ${totalClasses});\n`;
  });
  
  document.getElementById('sql-preview-results').innerText = resultsSql;
}

// Executes insertion SQL scripts
function executeInsertionTransaction() {
  const id = parseInt(document.getElementById('student-id-input').value);
  const name = document.getElementById('student-name-input').value.trim();
  const email = document.getElementById('student-email-input').value.trim();
  const dept = document.getElementById('student-dept-input').value;
  const sem = parseInt(document.getElementById('student-semester-input').value);
  const avatar = `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(name)}`;
  
  // Check duplicates
  const checkDup = window.db.query('SELECT COUNT(*) AS cnt FROM students WHERE id = ?', [id]);
  if (checkDup[0] && checkDup[0].cnt > 0) {
    showToast(`SQL Constraint Error: Student ID ${id} already exists.`, 'error');
    return;
  }
  
  try {
    // 1. Insert student
    window.db.query('INSERT INTO students VALUES (?, ?, ?, ?, ?, ?)', [id, name, email, dept, sem, avatar]);
    
    // 2. Insert results & attendance
    const courseGrades = [
      { code: 'CS101', val: parseInt(document.getElementById('score-cs101').value), credits: 3 },
      { code: 'DS201', val: parseInt(document.getElementById('score-ds201').value), credits: 4 },
      { code: 'DBMS301', val: parseInt(document.getElementById('score-dbms301').value), credits: 4 },
      { code: 'AI401', val: parseInt(document.getElementById('score-ai401').value), credits: 3 },
      { code: 'ENG102', val: parseInt(document.getElementById('score-eng102').value), credits: 2 }
    ];
    
    const getGradeAndGpa = (marks) => {
      if (marks >= 90) return { grade: 'A', gpa: 4.0 };
      if (marks >= 80) return { grade: 'B', gpa: 3.0 };
      if (marks >= 70) return { grade: 'C', gpa: 2.0 };
      if (marks >= 60) return { grade: 'D', gpa: 1.0 };
      return { grade: 'F', gpa: 0.0 };
    };
    
    courseGrades.forEach(g => {
      const { grade, gpa } = getGradeAndGpa(g.val);
      const totalClasses = g.credits * 15;
      const attended = Math.round(totalClasses * 0.9); // 90% default
      
      window.db.query('INSERT INTO results VALUES (?, ?, ?, ?, ?)', [id, g.code, g.val, grade, parseFloat(gpa)]);
      window.db.query('INSERT INTO attendance VALUES (?, ?, ?, ?)', [id, g.code, attended, totalClasses]);
    });
    
    showToast(`Transaction completed. Student #${id} added successfully.`, 'success');
    
    // Reset inputs & update next suggested ID
    document.getElementById('student-name-input').value = '';
    document.getElementById('student-email-input').value = '';
    document.getElementById('student-id-input').value = id + 1;
    
    generateInsertSqlPreviews();
    refreshDashboard();
  } catch (err) {
    showToast(`Transaction Failed: ${err.message}`, 'error');
    console.error(err);
  }
}

/* ==========================================================================
   RESET DATABASE CONTROL
   ========================================================================== */
function initDatabaseReset() {
  document.getElementById('btn-reset-db').addEventListener('click', () => {
    if (confirm('Are you sure you want to restore the database to seed data? All custom entries will be lost.')) {
      try {
        // Clear all tables
        window.db.query('DROP TABLE IF EXISTS students;');
        window.db.query('DROP TABLE IF EXISTS courses;');
        window.db.query('DROP TABLE IF EXISTS results;');
        window.db.query('DROP TABLE IF EXISTS attendance;');
        
        // Reinitialize
        window.db.init().then(() => {
          showToast('Database reset and seed dataset restored.', 'success');
          
          // Refresh views
          currentPage = 1;
          refreshDashboard();
          renderSchemaViewer();
          
          // Reset Suggested ID
          const maxIdRes = window.db.query('SELECT MAX(id) AS max_id FROM students');
          const nextId = maxIdRes[0] && maxIdRes[0].max_id ? maxIdRes[0].max_id + 1 : 1041;
          document.getElementById('student-id-input').value = nextId;
          generateInsertSqlPreviews();
        });
      } catch (err) {
        showToast('Failed to reset database.', 'error');
        console.error(err);
      }
    }
  });
}

/* ==========================================================================
   ADVANCED UTILITY HELPER FUNCTIONS (CSV IMPORT, BACKUP & RESTORE)
   ========================================================================== */

function importCSVData(csvText) {
  const lines = csvText.split(/\r?\n/);
  if (lines.length < 2) throw new Error("CSV file is empty or has no records.");
  
  // Parse header
  const headers = lines[0].split(',').map(h => h.trim().toUpperCase());
  
  // Validate headers
  const reqHeaders = ['ID', 'NAME', 'EMAIL', 'DEPARTMENT', 'SEMESTER', 'CS101', 'DS201', 'DBMS301', 'AI401', 'ENG102'];
  reqHeaders.forEach(rh => {
    if (!headers.includes(rh)) throw new Error(`Required header column '${rh}' is missing.`);
  });
  
  const getGradeAndGpa = (marks) => {
    if (marks >= 90) return { grade: 'A', gpa: 4.0 };
    if (marks >= 80) return { grade: 'B', gpa: 3.0 };
    if (marks >= 70) return { grade: 'C', gpa: 2.0 };
    if (marks >= 60) return { grade: 'D', gpa: 1.0 };
    return { grade: 'F', gpa: 0.0 };
  };
  
  const coursesList = [
    { code: 'CS101', credits: 3 },
    { code: 'DS201', credits: 4 },
    { code: 'DBMS301', credits: 4 },
    { code: 'AI401', credits: 3 },
    { code: 'ENG102', credits: 2 }
  ];
  
  let importCount = 0;
  let duplicateCount = 0;
  
  // Iterate lines
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    // Split columns handling potential quotes
    const cols = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(c => c.replace(/^"|"$/g, '').trim());
    if (cols.length < headers.length) continue;
    
    // Map columns
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx];
    });
    
    const id = parseInt(row['ID']);
    const name = row['NAME'];
    const email = row['EMAIL'];
    const dept = row['DEPARTMENT'];
    const sem = parseInt(row['SEMESTER']);
    
    if (isNaN(id) || !name || !email || !dept || isNaN(sem)) {
      throw new Error(`Invalid student metadata on row ${i + 1}.`);
    }
    
    // Check duplicates
    const check = window.db.query('SELECT COUNT(*) AS cnt FROM students WHERE id = ?', [id]);
    if (check[0] && check[0].cnt > 0) {
      duplicateCount++;
      continue;
    }
    
    // Insert student
    const avatar = `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(name)}`;
    window.db.query('INSERT INTO students VALUES (?, ?, ?, ?, ?, ?)', [id, name, email, dept, sem, avatar]);
    
    // Insert results & attendance
    coursesList.forEach(c => {
      const marks = parseInt(row[c.code]);
      if (isNaN(marks) || marks < 0 || marks > 100) {
        throw new Error(`Invalid marks for ${c.code} on row ${i + 1} (must be 0-100).`);
      }
      const { grade, gpa } = getGradeAndGpa(marks);
      const totalClasses = c.credits * 15;
      const attended = Math.round(totalClasses * 0.9);
      
      window.db.query('INSERT INTO results VALUES (?, ?, ?, ?, ?)', [id, c.code, marks, grade, parseFloat(gpa)]);
      window.db.query('INSERT INTO attendance VALUES (?, ?, ?, ?)', [id, c.code, attended, totalClasses]);
    });
    
    importCount++;
  }
  
  showToast(`CSV Import finished. Added: ${importCount} students. Skipped (duplicates): ${duplicateCount}`, 'success');
  
  // Clear file uploads
  document.getElementById('csv-file-input').value = '';
  document.getElementById('csv-filename').innerText = 'No file selected';
  document.getElementById('btn-import-csv').disabled = true;
  
  // Reset suggestions
  const maxIdRes = window.db.query('SELECT MAX(id) AS max_id FROM students');
  const nextId = maxIdRes[0] && maxIdRes[0].max_id ? maxIdRes[0].max_id + 1 : 1041;
  document.getElementById('student-id-input').value = nextId;
  generateInsertSqlPreviews();
  
  refreshDashboard();
}

function exportDatabaseSqlDump() {
  let sqlDump = `-- Apex Academy Database SQL Backup Dump\r\n`;
  sqlDump += `-- Generated on: ${new Date().toISOString()}\r\n\r\n`;
  
  sqlDump += `DROP TABLE IF EXISTS students;\r\n`;
  sqlDump += `CREATE TABLE students (id INT PRIMARY KEY, name STRING, email STRING, department STRING, semester INT, avatar STRING);\r\n\r\n`;
  
  sqlDump += `DROP TABLE IF EXISTS courses;\r\n`;
  sqlDump += `CREATE TABLE courses (course_code STRING PRIMARY KEY, course_name STRING, credits INT, instructor STRING);\r\n\r\n`;
  
  sqlDump += `DROP TABLE IF EXISTS results;\r\n`;
  sqlDump += `CREATE TABLE results (student_id INT, course_code STRING, marks INT, grade STRING, gpa DECIMAL);\r\n\r\n`;
  
  sqlDump += `DROP TABLE IF EXISTS attendance;\r\n`;
  sqlDump += `CREATE TABLE attendance (student_id INT, course_code STRING, classes_attended INT, total_classes INT);\r\n\r\n`;
  
  // Export Courses
  const courses = window.db.query('SELECT * FROM courses');
  courses.forEach(c => {
    sqlDump += `INSERT INTO courses VALUES ('${c.course_code}', '${c.course_name.replace(/'/g, "''")}', ${c.credits}, '${c.instructor.replace(/'/g, "''")}');\r\n`;
  });
  sqlDump += `\r\n`;
  
  // Export Students
  const students = window.db.query('SELECT * FROM students');
  students.forEach(s => {
    sqlDump += `INSERT INTO students VALUES (${s.id}, '${s.name.replace(/'/g, "''")}', '${s.email.replace(/'/g, "''")}', '${s.department.replace(/'/g, "''")}', ${s.semester}, '${s.avatar.replace(/'/g, "''")}');\r\n`;
  });
  sqlDump += `\r\n`;
  
  // Export Results
  const results = window.db.query('SELECT * FROM results');
  results.forEach(r => {
    sqlDump += `INSERT INTO results VALUES (${r.student_id}, '${r.course_code}', ${r.marks}, '${r.grade}', ${r.gpa.toFixed(1)});\r\n`;
  });
  sqlDump += `\r\n`;
  
  // Export Attendance
  const attendance = window.db.query('SELECT * FROM attendance');
  attendance.forEach(a => {
    sqlDump += `INSERT INTO attendance VALUES (${a.student_id}, '${a.course_code}', ${a.classes_attended}, ${a.total_classes});\r\n`;
  });
  sqlDump += `\r\n`;
  
  // Download file
  const blob = new Blob([sqlDump], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `apex_database_backup_${Date.now()}.sql`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  
  showToast('SQL Backup file generated.', 'success');
}

function restoreDatabaseSqlDump(sqlText) {
  if (!confirm('Are you sure you want to restore this database backup? All current registers will be overwritten.')) return;
  
  const lines = sqlText.split(/\r?\n/);
  const cleanCommands = [];
  let commandAccumulator = "";
  
  lines.forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('--')) return;
    
    commandAccumulator += trimmed + " ";
    if (trimmed.endsWith(';')) {
      cleanCommands.push(commandAccumulator);
      commandAccumulator = "";
    }
  });
  
  if (cleanCommands.length === 0) {
    throw new Error("No SQL commands found in backup file.");
  }
  
  // Run all commands sequentially
  cleanCommands.forEach(cmd => {
    window.db.query(cmd);
  });
  
  showToast('Database restored successfully from backup.', 'success');
  
  // Refresh views
  currentPage = 1;
  refreshDashboard();
  renderSchemaViewer();
  
  const maxIdRes = window.db.query('SELECT MAX(id) AS max_id FROM students');
  const nextId = maxIdRes[0] && maxIdRes[0].max_id ? maxIdRes[0].max_id + 1 : 1041;
  document.getElementById('student-id-input').value = nextId;
  generateInsertSqlPreviews();
}
