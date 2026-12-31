# GOODNESS ACADEMY — Full-Stack School Portal

A modern, responsive full-stack school management and student portal built with **React + Vite + Vanilla CSS** on the frontend and **Express + Node.js SQLite (`node:sqlite`)** on the backend.

## Features (12 Portal Modules + Role Management)

- **Profile** — View & edit personal details, guardian contact, bio, and password
- **Events** — School calendar with category filters, date cards, and Teacher/Admin CRUD
- **Staffs** — Faculty directory filterable by department with direct messaging
- **Attendance** — Term rate bar, daily status grid, and Teacher/Admin roll call
- **Chatbox** — Two-way messaging between students, teachers, counselors, and admin
- **GradeSheet** — Term-by-term CA + Exam report card, GPA calculation, and Teacher score entry
- **Gallery** — Campus photo albums with interactive lightbox viewer
- **Fees Details** — Tuition invoices in Nigerian Naira (`₦`), demo checkout payments, receipt history, and Admin invoicing
- **Notices** — Official circulars with `NEW` unread badges and Teacher/Admin broadcasts
- **Assignments** — Homework listing, student submissions, feedback, and Teacher grading
- **Exams** — Exam timetable, hall assignments, syllabus scope, and scheduling
- **Library** — Searchable book catalog, borrowing/returning with live copy tracking
- **Management Overview** — Admin/Teacher snapshot with tuition progress, recent payments, and student roster
- **Global Search & Notifications** — Live search across events, staff, notices, assignments, books, and exams

## Tech Stack

- **Frontend:** React 18, Vite 6, Lucide Icons, Vanilla CSS design tokens
- **Backend:** Express 4, Cookie + Bearer session auth (`scrypt` password hashing, SHA-256 hashed session tokens, RBAC)
- **Database:** SQLite via Node.js 22 built-in `node:sqlite` (`data/goodness_academy.sqlite`)

## Running Locally

```bash
cd /home/antigravity/goodness-academy
npm install
npm run build
npm start
```

The production server serves both the REST API (`/api/*`) and the built frontend on `http://localhost:3001`.

For frontend development with hot reload:

```bash
npm run dev        # Express API on :3001
npm run dev:client # Vite dev server on :5173 (proxies /api -> :3001)
```

## Demo Accounts

You can switch roles anytime from the sidebar/drawer or Sign In screen:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Student** | `alex@goodnessacademy.edu.ng` | `Student123!` |
| **Teacher** | `funke.okafor@goodnessacademy.edu.ng` | `Teacher123!` |
| **Admin** | `admin@goodnessacademy.edu.ng` | `Admin123!` |
