# Habit Failure Forensics

**Habit Failure Forensics (HFF)** is a production-ready, full-stack web application designed to track habits and diagnose failures using an advanced algorithmic Risk Engine and Google Gemini's AI. Unlike traditional habit trackers that just show you when you missed a day, HFF analyzes *why* you failed, detects patterns of inconsistency, and proposes actionable, AI-driven redesigns (including tailored micro-habits and immediate rewards) to get you back on track.

## ✨ Key Features
- **Advanced 4-Signal Risk Engine**: A nightly cron job that calculates a habit "Risk Score" out of 100 based on consecutive misses, streak drops, day-of-week patterns, and skipping trends.
- **AI-Powered Diagnostics**: Automatically takes an immutable snapshot of your habit history when a failure is detected, routing the data to a background worker queue for analysis by Google Gemini.
- **Actionable Redesigns**: Generates highly specific structural redesigns for failing habits, suggesting new cues, micro-habits, and psychological rewards.
- **Interactive Visual Timeline**: A GitHub-style heat map to visualize habit consistency, completions, skips, and failures.
- **Vacation Mode**: Pause all active habits globally without breaking your historical streak momentum.
- **Modern UI/UX**: Built with React and Tailwind CSS featuring a glassmorphism design system, smooth micro-animations, and a highly responsive grid layout.

---

## 🏗️ Architecture Stack
- **Frontend**: React 18, Vite, Tailwind CSS, Lucide React, React Router.
- **Backend**: Node.js, Express.js.
- **Database & Auth**: Supabase (PostgreSQL with Row Level Security).
- **Background Jobs**: Redis (ioredis) queue processed by a dedicated forensics worker.
- **AI Integration**: Google Gemini API (`@google/genai`).

---

## 🚀 Local Setup & Installation

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher)
- [Redis](https://redis.io/) (Running locally or via a cloud provider like Upstash)
- A [Supabase](https://supabase.com/) project
- A [Google Gemini API Key](https://aistudio.google.com/app/apikey)

### 1. Database Setup (Supabase)
1. In your Supabase dashboard, execute the SQL schema to create your tables (`habits`, `habit_logs`, `failures`, `redesign_proposals`).
2. Ensure you have run the latest migrations (including the addition of `micro_habit` and `reward` columns).
3. Enable Row Level Security (RLS) policies to ensure users can only access their own data.

### 2. Backend Setup
Navigate to the backend directory:
```bash
cd backend
npm install
```

Create a `.env` file in the `backend` directory:
```env
PORT=5000
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
GEMINI_API_KEY=your_gemini_api_key
REDIS_URL=redis://localhost:6379
```

Start the backend server (this will automatically start the API, the Redis worker, and the cron jobs):
```bash
npm run dev
```

### 3. Frontend Setup
Navigate to the frontend directory:
```bash
cd frontend
npm install
```

Create a `.env` file in the `frontend` directory:
```env
VITE_API_URL=http://localhost:5000/api
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Start the Vite development server:
```bash
npm run dev
```

The application will be available at `http://localhost:5173`.

---

## 🚢 Deployment

Because this project is structured as a decoupled frontend and backend, they should be deployed independently.

1. **Database**: Supabase handles the cloud database natively.
2. **Backend (Node/Express)**: Deploy the `backend/` folder to platforms like **Render**, **Railway**, or **Heroku**. 
   - Ensure you provision a Redis instance on your hosting platform.
   - Set the start command to `npm start` (or `node server.js`).
   - Add all environment variables (including the production `REDIS_URL`).
3. **Frontend (Vite/React)**: Deploy the `frontend/` folder to platforms like **Vercel**, **Netlify**, or **Cloudflare Pages**.
   - Build command: `npm run build`
   - Output directory: `dist`
   - Set the `VITE_API_URL` environment variable to point to your newly deployed backend URL.

---

## 🧹 Maintenance
To securely wipe test data and prepare the database for production users, run the provided SQL script in your Supabase SQL Editor:
`backend/supabase/scripts/truncate_test_data.sql`

*(Note: This script will delete all habit and tracking data, but preserves user accounts).*

---

## 📄 License
This project is open-source and available under the MIT License.
