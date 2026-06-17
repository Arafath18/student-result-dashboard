// db.js
// Initialize database using AlaSQL running entirely in the browser.

const db = {
  // Initialize the database structure
  init: function() {
    return new Promise((resolve, reject) => {
      try {
        // Create schema
        alasql(`
          CREATE TABLE IF NOT EXISTS students (
            id INT PRIMARY KEY,
            name STRING,
            email STRING,
            department STRING,
            semester INT,
            avatar STRING
          );
        `);

        alasql(`
          CREATE TABLE IF NOT EXISTS courses (
            course_code STRING PRIMARY KEY,
            course_name STRING,
            credits INT,
            instructor STRING
          );
        `);

        alasql(`
          CREATE TABLE IF NOT EXISTS results (
            student_id INT,
            course_code STRING,
            marks INT,
            grade STRING,
            gpa DECIMAL
          );
        `);

        alasql(`
          CREATE TABLE IF NOT EXISTS attendance (
            student_id INT,
            course_code STRING,
            classes_attended INT,
            total_classes INT
          );
        `);

        // Seed if empty
        const studentCount = alasql('SELECT VALUE COUNT(*) FROM students');
        if (!studentCount || studentCount === 0) {
          this.seed();
        }

        resolve(true);
      } catch (err) {
        console.error("Database initialization error:", err);
        reject(err);
      }
    });
  },

  // Seeds the tables with mock academic data
  seed: function() {
    // 1. Seed Courses
    const courses = [
      { code: 'CS101', name: 'Intro to Computer Science', credits: 3, instructor: 'Dr. Alan Turing' },
      { code: 'DS201', name: 'Data Structures & Algorithms', credits: 4, instructor: 'Dr. Grace Hopper' },
      { code: 'DBMS301', name: 'Database Management Systems', credits: 4, instructor: 'Dr. Edgar Codd' },
      { code: 'AI401', name: 'Intro to Artificial Intelligence', credits: 3, instructor: 'Dr. Marvin Minsky' },
      { code: 'ENG102', name: 'Technical Writing', credits: 2, instructor: 'Prof. Mary Shelley' }
    ];

    courses.forEach(c => {
      alasql('INSERT INTO courses VALUES (?, ?, ?, ?)', [c.code, c.name, c.credits, c.instructor]);
    });

    // 2. Seed Students (40 diverse entries)
    const studentNames = [
      "Liam Johnson", "Olivia Smith", "Noah Williams", "Emma Brown", "Oliver Jones",
      "Ava Garcia", "Elijah Miller", "Charlotte Davis", "William Rodriguez", "Sophia Martinez",
      "James Hernandez", "Amelia Lopez", "Benjamin Gonzalez", "Isabella Wilson", "Lucas Anderson",
      "Mia Thomas", "Henry Taylor", "Evelyn Moore", "Alexander Jackson", "Harper Martin",
      "Mason Lee", "Camila Perez", "Michael Thompson", "Gianna White", "Ethan Harris",
      "Abigail Sanchez", "Daniel Clark", "Luna Ramirez", "Jacob Lewis", "Ella Robinson",
      "Logan Walker", "Elizabeth Young", "Jackson Allen", "Sofia King", "Sebastian Wright",
      "Avery Scott", "Jack Torres", "Scarlett Nguyen", "Aiden Hill", "Emily Flores"
    ];

    const departments = ["Computer Science", "Data Science", "Cyber Security", "Software Engineering"];

    const getGradeAndGpa = (marks) => {
      if (marks >= 90) return { grade: 'A', gpa: 4.0 };
      if (marks >= 80) return { grade: 'B', gpa: 3.0 };
      if (marks >= 70) return { grade: 'C', gpa: 2.0 };
      if (marks >= 60) return { grade: 'D', gpa: 1.0 };
      return { grade: 'F', gpa: 0.0 };
    };

    studentNames.forEach((name, index) => {
      const id = 1001 + index;
      const email = name.toLowerCase().replace(/\s+/g, ".") + "@university.edu";
      const dept = departments[index % departments.length];
      const semester = (index % 4) + 1; // Semester 1, 2, 3, 4
      const avatar = `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(name)}`;

      // Insert Student
      alasql('INSERT INTO students VALUES (?, ?, ?, ?, ?, ?)', [id, name, email, dept, semester, avatar]);

      // Seed Results & Attendance for each student in all 5 courses
      courses.forEach(c => {
        // Generate a repeatable yet pseudo-random mark
        const seedVal = (id * c.code.charCodeAt(0) + c.code.charCodeAt(2)) % 100;
        let marks = 55 + (seedVal % 45); // general range: 55 - 99
        
        // Inject random variation/failures
        if (id % 9 === 0 && c.code === 'DBMS301') marks = 42; // Fail
        if (id % 13 === 0 && c.code === 'DS201') marks = 48; // Fail
        if (id % 15 === 0 && c.code === 'AI401') marks = 35; // Fail

        const { grade, gpa } = getGradeAndGpa(marks);
        alasql('INSERT INTO results VALUES (?, ?, ?, ?, ?)', [id, c.code, marks, grade, parseFloat(gpa)]);

        // Attendance seeding (classes attended / total classes)
        const totalClasses = c.credits * 15; // e.g. 3 credits * 15 weeks = 45 classes
        const missedClasses = seedVal % 7; // miss 0 to 6 classes
        const classesAttended = Math.max(0, totalClasses - missedClasses);
        alasql('INSERT INTO attendance VALUES (?, ?, ?, ?)', [id, c.code, classesAttended, totalClasses]);
      });
    });
  },

  // Standard safe query interface
  query: function(sqlStr, params = []) {
    return alasql(sqlStr, params);
  },

  // Get preset SQL statements
  presetQueries: [
    {
      id: 'gpa_ranking',
      name: '🏆 Top 10 Student GPA Rankings',
      sql: `SELECT s.id, s.name, s.department, ROUND(AVG(r.gpa), 2) AS gpa, ROUND(AVG(r.marks), 1) AS avg_marks 
FROM students s 
JOIN results r ON s.id = r.student_id 
GROUP BY s.id, s.name, s.department 
ORDER BY gpa DESC, avg_marks DESC 
LIMIT 10;`
    },
    {
      id: 'failing_alerts',
      name: '🚨 Student Academic Warning (Marks < 50)',
      sql: `SELECT s.id, s.name, r.course_code, c.course_name, r.marks, r.grade 
FROM students s 
JOIN results r ON s.id = r.student_id 
JOIN courses c ON r.course_code = c.course_code 
WHERE r.marks < 50 
ORDER BY r.marks ASC;`
    },
    {
      id: 'dept_gpa',
      name: '📊 Average GPA & Attendance by Department',
      sql: `SELECT s.department, 
       ROUND(AVG(r.gpa), 2) AS avg_gpa, 
       ROUND(AVG(a.classes_attended / a.total_classes * 100), 1) AS avg_attendance_pct
FROM students s 
JOIN results r ON s.id = r.student_id 
JOIN attendance a ON s.id = a.student_id AND r.course_code = a.course_code
GROUP BY s.department 
ORDER BY avg_gpa DESC;`
    },
    {
      id: 'course_stats',
      name: '📚 Course Analysis & Grade Distribution',
      sql: `SELECT c.course_code, c.course_name, c.instructor,
       ROUND(AVG(r.marks), 1) AS avg_marks, 
       COUNT(CASE WHEN r.grade = 'A' THEN 1 END) AS count_A,
       COUNT(CASE WHEN r.grade = 'F' THEN 1 END) AS count_F
FROM courses c 
JOIN results r ON c.course_code = r.course_code 
GROUP BY c.course_code, c.course_name, c.instructor 
ORDER BY avg_marks DESC;`
    },
    {
      id: 'attendance_risk',
      name: '⚠️ Attendance Alerts (< 80% Attendance)',
      sql: `SELECT s.id, s.name, c.course_name, a.classes_attended, a.total_classes,
       ROUND(a.classes_attended / a.total_classes * 100, 1) AS attendance_percentage
FROM students s
JOIN attendance a ON s.id = a.student_id
JOIN courses c ON a.course_code = c.course_code
WHERE (a.classes_attended / a.total_classes * 100) < 80.0
ORDER BY attendance_percentage ASC;`
    }
  ]
};
window.db = db;
