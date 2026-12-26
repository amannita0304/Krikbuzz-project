# Krikbuzz Live 🏏

**Every Ball. Every Moment.**

Krikbuzz Live is a full-stack cricket platform that combines live match updates with interactive fan engagement, predictions, and AI-powered cricket assistance.

**Live Application:** https://aman-krikbuzz.vercel.app/

## Features

- Live cricket match centre
- Live score updates using WebSockets
- Ball-by-ball commentary
- AI-powered cricket assistant using Google Gemini
- Live chat for cricket fans
- Match prediction system
- Leaderboard and prediction scoring
- User authentication using JWT
- Responsive dark-themed interface

## Tech Stack

| Category | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| Authentication | JSON Web Token |
| Real-time communication | WebSocket |
| AI integration | Google Gemini API |
| Cricket data | ESPNcricinfo through API.SH |
| Frontend deployment | Vercel |
| Backend deployment | Render |

## Project Structure

```text
Krikbuzz-project/
├── client/
│   └── src/
├── server/
│   └── src/
├── README.md
├── ARCHITECTURE.md
└── .env.example
```

## Getting Started

### Prerequisites

- Node.js
- npm
- MongoDB Atlas account
- Google Gemini API key (for AI features)

### Backend Setup

```bash
cd server
npm install
```

Create a `.env` file using the variables documented in `.env.example`.

Start the backend:

```bash
npm run dev
```

### Frontend Setup

Open another terminal:

```bash
cd client
npm install
```

Create a `.env` file with the frontend configuration.

```env
VITE_API_URL=http://localhost:5000/api
VITE_WS_URL=ws://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

## Environment Variables

Backend configuration:

- `MONGO_URI`
- `JWT_SECRET`
- `CLIENT_URL`
- `GEMINI_API_KEY`
- `APISH_KEY`
- `APISH_SYNC_ENABLED`

Frontend configuration:

- `VITE_API_URL`
- `VITE_WS_URL`

Never commit actual API keys, passwords, database credentials, or `.env` files.

## Feature Status

Update this section to reflect the exact state of the submitted build.

| Feature | Status |
|---|---|
| Authentication | Implemented |
| Live match centre | Implemented |
| WebSocket updates | Implemented |
| Ball-by-ball commentary | Implemented |
| Predictions | Implemented |
| Leaderboard | Implemented |
| Live chat | Implemented |
| AI assistant | Implemented |
| External provider synchronization | Configurable; disabled by default |

## Test Accounts

Add dedicated evaluation accounts here after verifying they work.

Do not publish personal accounts or real passwords. Provide safe demo credentials if required by the evaluation team.

## AI Usage Disclosure

AI tools were used as development assistance during the project for technical guidance, debugging, code review, and documentation support.

The developer is responsible for understanding, testing, and validating the submitted implementation.

## Deployment

- Frontend: Vercel
- Backend: Render
- Database: MongoDB Atlas

**Live Demo:** https://aman-krikbuzz.vercel.app/

## Developer

Aman Yadav  
MNNIT Allahabad

Built with a passion for cricket and full-stack development.