Mandi Ledger: Phase 1

Needs Node.js 20.6+ and Docker Desktop.

Database: cd database then docker compose up -d
Backend: cd backend, copy .env.example to .env, set JWT_SECRET (long random text) and ADMIN_PASSWORD, then npm install and npm start
Frontend (second terminal): cd frontend, npm install, npm run dev, then open http://localhost:5173

Sign in as admin with your ADMIN_PASSWORD (used only when the admin is first created).