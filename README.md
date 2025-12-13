# studyguardian - Complete Setup Guide

A comprehensive study monitoring platform with real-time engagement tracking, AI-powered insights, and structured study routines.

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Backend Setup](#backend-setup)
3.ate cluster → Get connection string
3. Whitelist your IP (0.0.0.0/0 for development)
4. Create database user
5. Use in .env:
```bash
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/studyguardian
```

### Generating JWT Secrets

```bash
# In terminal (Node.js):
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Run twice and use outputs for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`

---

## Running the Application

### 1. Start Backend (Terminal 1)

```bash
cd backend
npm run dev
```

Expected output:
```
MongoDB Connected: localhost
Server running on port 5000
```

### 2. Start Frontend (Terminal 2)

```bash
cd frontend
npm start
```

Expected output:
```
Compiled successfully!
You can now view studyguardian-frontend in the browser.
Local: http://localhost:3000
```

### 3. Verify Connection

Open browser at `http://localhost:3000` - You should see the login page.

---

## File Structure

```
studyguardian/
│
├── backend/
│   ├── config/
│   │   ├── database.js          # MongoDB connection
│   │   └── passport.js          # OAuth configuration
│   │
│   ├── middleware/
│   │   ├── auth.js              # JWT authentication
│   │   └── errorHandler.js     # Error handling
│   │
│   ├── models/
│   │   ├── User.js              # User schema
│   │   ├── Room.js              # Study room schema
│   │   ├── Routine.js           # Self-study routine schema
│   │   ├── Session.js           # Study session schema
│   │   └── RefreshToken.js      # Token management
│   │
│   ├── routes/
│   │   ├── auth.js              # Authentication routes
│   │   ├── rooms.js             # Room management routes
│   │   ├── routines.js          # Self-study routes
│   │   ├── interactions.js      # Interaction tracking
│   │   └── ai.js                # AI features
│   │
│   ├── services/
│   │   ├── emailService.js      # Email notifications
│   │   └── grokService.js       # AI integration
│   │
│   ├── uploads/pdfs/            # PDF storage
│   ├── server.js                # Main server file
│   ├── .env                     # Environment variables
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── auth/
│   │   │   │   ├── Login.js
│   │   │   │   ├── Register.js
│   │   │   │   └── OAuth.js
│   │   │   ├── student/
│   │   │   │   ├── StudentDashboard.js
│   │   │   │   ├── StudyPlan.js
│   │   │   │   ├── StudentPDFViewer.js
│   │   │   │   └── WebcamMonitor.js
│   │   │   ├── teacher/
│   │   │   │   ├── TeacherDashboard.js
│   │   │   │   ├── RoomCreation.js
│   │   │   │   └── LiveMetrics.js
│   │   │   └── shared/
│   │   │       ├── Analytics.js
│   │   │       └── Notifications.js
│   │   │
│   │   ├── services/
│   │   │   ├── api.js           # API client
│   │   │   └── socket.js        # WebSocket client
│   │   │
│   │   ├── utils/
│   │   │   ├── mediaProcessor.js # Webcam processing
│   │   │   └── pdfExporter.js   # PDF/CSV export
│   │   │
│   │   ├── App.js               # Main app component
│   │   ├── index.js
│   │   └── index.css
│   │
│   ├── .env
│   ├── package.json
│   └── tailwind.config.js
│
└── README.md
```

---

## Testing the Features

### 1. Teacher Workflow

**Step 1: Register as Teacher**
```
1. Go to http://localhost:3000/register
2. Fill in:
   - Email: teacher@example.com
   - Password: teacher123
   - Name: Test Teacher
   - Role: Teacher
3. Click "Register"
```

**Step 2: Create a Room**
```
1. On Teacher Dashboard, click "Create Room"
2. Enter:
   - Title: Math Class
   - Code: MATH01 (6+ characters)
3. Click "Create"
```

**Step 3: Upload PDF**
```
1. Select the room "Math Class"
2. Click "Upload PDF"
3. Choose a PDF file (< 10MB)
4. Wait for upload confirmation
```

**Step 4: Add Students**
```
1. In the room, click "Add Student"
2. Enter student email: student@example.com
3. Student will receive invitation email
```

### 2. Student Workflow

**Step 1: Register as Student**
```
1. Go to http://localhost:3000/register
2. Fill in:
   - Email: student@example.com
   - Password: student123
   - Name: Test Student
   - Role: Student
3. Click "Register"
```

**Step 2: Join Room**
```
Option A: Use Room Code
1. On Student Dashboard, click "Join Room"
2. Enter code: MATH01
3. Click "Join"

Option B: Accept Invitation
1. Check email for invitation
2. Click link or enter code from email
```

**Step 3: Create Self-Study Routine**
```
1. Click "Create Study Plan"
2. Fill in:
   - Title: Weekly Study
   - Type: Weekly
   - Start Date: Today
   - End Date: 7 days from today
   - Subject: Math, Target: 2 hours
   - Study Time: 18:00 - 20:00
3. Click "Create"
```

**Step 4: Start Study Session**
```
For Room Session:
1. Select "Math Class" room
2. Click "Start Session"
3. Allow webcam access
4. PDF loads automatically

For Self-Study:
1. Select "Math" subject from routine
2. Click "Start Session"
3. Upload 1-3 PDFs (optional)
4. Allow webcam access
```

**Step 5: During Study Session**
```
- Webcam monitors presence, posture, blinks
- Highlight text by selecting
- Navigate PDF (scroll, zoom, page change)
- View real-time stats
- Minimize webcam to enlarge PDF view
```

**Step 6: End Session**
```
1. Click "End Session"
2. View summary with:
   - Duration, highlights, presence %
   - AI-generated insights
3. Export highlights as PDF/CSV
4. Share report with teacher (email or room)
```

### 3. Teacher Monitoring

**Real-Time Monitoring**
```
1. Open room with active students
2. View live metrics:
   - Presence status
   - Posture quality
   - Highlight count
   - Page activity
3. See graphs:
   - Blink rate over time
   - Time per page
   - Presence percentage
4. Send messages to guide students
```

**Historical Reports**
```
1. Select room
2. Click "View Reports"
3. Choose date range
4. View:
   - All sessions
   - Student performance
   - Engagement analytics
```

### 4. Testing Webcam Features

**Presence Detection**
```
- Sit in front of webcam: Status shows "Present"
- Move away: Alert triggers after 30 seconds
- Return: Status updates to "Present"
```

**Posture Detection**
```
- Sit upright: Status shows "Good posture"
- Slouch: Status shows "Slouched"
- Lean back: Status shows "Leaning back"
```

**Blink Detection**
```
- Normal blinking: Blink rate 15-20/min
- Close eyes: Blink detected
- Rate calculated and displayed
```

**Object Detection**
```
- Hold phone: Alert "Phone detected"
- Remove distractions: Status clears
```

**Noise Detection**
```
- Quiet environment: "Low noise"
- Loud environment: "High noise" [Frontend Setup](#frontend-setup)
4. [Environment Configuration](#environment-configuration)
5. [Running the Application](#running-the-application)
6. [File Structure](#file-structure)
7. [Testing the Features](#testing-the-features)
8. [Troubleshooting](#troubleshooting)

---

## Prerequisites

Before starting, ensure you have:

- **Node.js** (v16 or higher) - [Download](https://nodejs.org/)
- **MongoDB** (local or Atlas) - [Download](https://www.mongodb.com/try/download/community) or [Atlas](https://www.mongodb.com/cloud/atlas)
- **Git** - [Download](https://git-scm.com/)
- **Code Editor** (VS Code recommended)

### Required API Keys

1. **Google OAuth** (optional):
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a project → APIs & Services → Credentials
   - Create OAuth 2.0 Client ID (Web application)
   - Authorized redirect URI: `http://localhost:5000/api/auth/google/callback`

2. **GitHub OAuth** (optional):
   - Go to GitHub Settings → Developer settings → OAuth Apps
   - Create New OAuth App
   - Authorization callback URL: `http://localhost:5000/api/auth/github/callback`

3. **Grok API**:
   - Visit [x.ai](https://x.ai/) to get API access
   - Alternative: Use OpenAI API (modify `grokService.js`)

4. **Gmail App Password** (for emails):
   - Go to Google Account → Security → 2-Step Verification
   - App passwords → Generate new app password

---

## Backend Setup

### Step 1: Navigate to Backend Directory

```bash
cd studyguardian/backend
```

### Step 2: Install Dependencies

```bash
npm install
```

This installs:
- express, mongoose, bcrypt, jsonwebtoken
- passport, passport-google-oauth20, passport-github2
- socket.io, nodemailer, cors, dotenv
- express-fileupload, axios, uuid, express-validator

### Step 3: Create .env File

Create `backend/.env` with your credentials:

```bash
# Server
PORT=5000
NODE_ENV=development

# MongoDB (choose one)
# Local MongoDB:
MONGODB_URI=mongodb://localhost:27017/studyguardian

# OR MongoDB Atlas:
# MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/studyguardian

# JWT Secrets (generate random strings)
JWT_ACCESS_SECRET=your_32_character_random_string_here
JWT_REFRESH_SECRET=another_32_character_random_string_here
JWT_ACCESS_EXPIRY=30m
JWT_REFRESH_EXPIRY=7d

# Google OAuth (optional)
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback

# GitHub OAuth (optional)
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
GITHUB_CALLBACK_URL=http://localhost:5000/api/auth/github/callback

# Frontend URL
FRONTEND_URL=http://localhost:3000

# Email (Gmail)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASSWORD=your_16_digit_app_password

# Grok API
GROK_API_KEY=your_grok_api_key
GROK_API_URL=https://api.x.ai/v1/chat/completions

# File Upload
MAX_FILE_SIZE=10485760
UPLOAD_DIR=./uploads/pdfs
```

### Step 4: Create Upload Directory

```bash
mkdir -p uploads/pdfs/personal
```

### Step 5: Start Backend Server

```bash
# Development mode (with nodemon)
npm run dev

# OR Production mode
npm start
```

You should see:
```
MongoDB Connected: localhost
Server running on port 5000
Environment: development
```

---

## Frontend Setup

### Step 1: Navigate to Frontend Directory

Open a **new terminal** and:

```bash
cd studyguardian/frontend
```

### Step 2: Install Dependencies

```bash
npm install
```

This installs:
- react, react-dom, react-router-dom
- react-pdf, axios, socket.io-client
- @mediapipe/holistic, @tensorflow/tfjs, @tensorflow-models/coco-ssd
- chart.js, react-chartjs-2, jspdf, papaparse
- tailwindcss (for styling)

### Step 3: Create .env File

Create `frontend/.env`:

```bash
REACT_APP_API_URL=http://localhost:5000
REACT_APP_SOCKET_URL=http://localhost:5000
```

### Step 4: Initialize Tailwind CSS

Already configured in provided files, but verify:

```bash
# Should already exist:
# tailwind.config.js
# src/index.css (with @tailwind directives)
```

### Step 5: Start Frontend Server

```bash
npm start
```

Browser should open automatically at `http://localhost:3000`

---

## Environment Configuration

### MongoDB Setup

**Option 1: Local MongoDB**
```bash
# Install MongoDB Community Edition
# Start MongoDB service
mongod --dbpath=/path/to/data/directory

# Use in .env:
MONGODB_URI=mongodb://localhost:27017/studyguardian
```

**Option 2: MongoDB Atlas (Cloud)**
1. Create free account at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Cre
```

---

## Troubleshooting

### Backend Issues

**MongoDB Connection Failed**
```bash
# Error: "MongooseServerSelectionError"
# Solution:
1. Check MongoDB is running: mongod
2. Verify MONGODB_URI in .env
3. For Atlas: Check IP whitelist and credentials
```

**Port Already in Use**
```bash
# Error: "EADDRINUSE: address already in use"
# Solution:
# Find process on port 5000
lsof -i :5000  # Mac/Linux
netstat -ano | findstr :5000  # Windows

# Kill the process
kill -9 <PID>  # Mac/Linux
taskkill /PID <PID> /F  # Windows

# OR change PORT in .env
PORT=5001
```

**JWT Token Error**
```bash
# Error: "Invalid token" or "Token expired"
# Solution:
1. Clear browser localStorage
2. Re-login
3. Verify JWT secrets in .env are set
```

**File Upload Failed**
```bash
# Error: "File too large" or "No file uploaded"
# Solution:
1. Check file size < 10MB
2. Verify UPLOAD_DIR exists
3. Check file is PDF format
```

### Frontend Issues

**Cannot Connect to Backend**
```bash
# Error: "Network Error" or "Failed to fetch"
# Solution:
1. Verify backend is running on port 5000
2. Check REACT_APP_API_URL in frontend/.env
3. Clear browser cache
4. Check CORS settings in backend
```

**Webcam Not Working**
```bash
# Error: "Permission denied" or "Camera not found"
# Solution:
1. Allow camera permissions in browser
2. Check no other app is using camera
3. Try different browser (Chrome recommended)
4. Use HTTPS for production (required for camera)
```

**PDF Not Loading**
```bash
# Error: "Failed to load PDF"
# Solution:
1. Check PDF file is valid
2. Verify file uploaded successfully (check uploads/pdfs/)
3. Check file permissions
4. Try re-uploading PDF
```

**Socket Connection Issues**
```bash
# Error: "WebSocket connection failed"
# Solution:
1. Verify backend Socket.IO is running
2. Check REACT_APP_SOCKET_URL in .env
3. Disable browser extensions (ad blockers)
4. Check firewall settings
```

**MediaPipe/TensorFlow Errors**
```bash
# Error: "Failed to load model"
# Solution:
1. Check internet connection (models load from CDN)
2. Clear browser cache
3. Wait for models to download (first load takes time)
4. Check browser console for specific errors
```

### Common Development Issues

**Hot Reload Not Working**
```bash
# Frontend changes not reflecting
# Solution:
1. Stop frontend (Ctrl+C)
2. Clear node_modules/.cache
3. Restart: npm start
```

**Environment Variables Not Loading**
```bash
# .env changes not taking effect
# Solution:
1. Restart server (backend or frontend)
2. Verify .env file location
3. Check variable names (REACT_APP_ prefix for frontend)
```

**Database Data Issues**
```bash
# Reset database for fresh start:
# In MongoDB shell or Compass:
use studyguardian
db.dropDatabase()

# Restart backend - collections will be recreated
```

---

## Production Deployment

### Environment Variables for Production

**Backend (.env)**
```bash
NODE_ENV=production
PORT=5000
MONGODB_URI=your_production_mongodb_uri
JWT_ACCESS_SECRET=strong_random_secret_32_chars
JWT_REFRESH_SECRET=strong_random_secret_32_chars
FRONTEND_URL=https://your-frontend-domain.com
# ... other variables
```

**Frontend (.env.production)**
```bash
REACT_APP_API_URL=https://your-backend-domain.com
REACT_APP_SOCKET_URL=https://your-backend-domain.com
```

### Build Commands

**Frontend**
```bash
cd frontend
npm run build
# Deploy the 'build' folder to hosting service
```

**Backend**
```bash
cd backend
npm start
# Deploy to Node.js hosting (Heroku, DigitalOcean, AWS, etc.)
```

### HTTPS Requirements

- **Webcam/Microphone**: Requires HTTPS in production
- **Use Let's Encrypt** for free SSL certificates
- **Configure nginx/Apache** as reverse proxy

---

## Additional Resources

- **React Documentation**: https://react.dev/
- **Express.js**: https://expressjs.com/
- **MongoDB**: https://docs.mongodb.com/
- **Socket.IO**: https://socket.io/docs/
- **MediaPipe**: https://google.github.io/mediapipe/
- **TensorFlow.js**: https://www.tensorflow.org/js

---

## Support

For issues or questions:
1. Check troubleshooting section above
2. Review browser console for errors
3. Check backend terminal for error logs
4. Verify all environment variables are set

---

## License

MIT License - Free to use and modify

---

**Next Steps**: After completing setup, you'll have:
- ✅ Teacher and student registration/login
- ✅ Room creation and PDF management
- ✅ Self-study routines with progress tracking
- ✅ Real-time webcam monitoring
- ✅ PDF interaction tracking
- ✅ Analytics with Chart.js visualizations
- ✅ AI-powered insights and summaries
- ✅ Email notifications
- ✅ Report generation and sharing

Start with the testing section to verify all features work correctly!