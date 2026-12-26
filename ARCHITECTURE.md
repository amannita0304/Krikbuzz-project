# Krikbuzz Live — System Architecture

## 1. Project Overview

Krikbuzz Live is a full-stack cricket application designed to provide a real-time match-following experience.

The application supports:
- Live match scoreboards and ball-by-ball updates.
- Match simulation and external cricket data integration.
- Live fan chat and ball-by-ball commentary.
- Over-based predictions and leaderboard scoring.
- AI-powered match assistance.
- User authentication and role-based access.

The system uses a React frontend, an Express.js backend, MongoDB for persistent storage, and WebSockets for real-time communication.

## 2. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT-based authentication |
| Real-time communication | WebSocket (`ws`) |
| External cricket data | API.SH (ESPNcricinfo provider) |
| AI integration | Gemini API |
| Deployment | Vercel (frontend), Render (backend) |

## 3. High-Level Architecture

```mermaid
flowchart TD
    A[User / Browser] --> B[React Frontend]
    B -->|HTTP REST API| C[Express Backend]
    B <-->|WebSocket /ws| D[WebSocket Hub]

    C --> E[Authentication Middleware]
    C --> F[Match Routes]
    C --> G[Auth Routes]
    C --> H[Provider Routes]

    F --> I[Backend Services]
    H --> I
    G --> J[User Model]

    I --> K[MongoDB]
    J --> K

    I --> L[Match Simulator]
    I --> M[API.SH Provider]
    I --> N[Gemini AI Services]

    D --> K
    D --> B
```

The frontend communicates with the backend through REST APIs for normal operations and WebSockets for real-time match events.

MongoDB stores application data, while external services provide cricket data and AI functionality.

## 4. Backend Architecture

The backend follows a modular structure that separates application setup, routing, middleware, database models, services and real-time communication.

### Application Entry Points

**`server/src/server.js`**

Responsible for starting the backend:
- Loads environment variables.
- Connects to MongoDB.
- Creates the HTTP server.
- Initializes the WebSocket hub.
- Exposes broadcasting functions through Express application locals.
- Starts provider synchronization only when `APISH_SYNC_ENABLED=true`.

**`server/src/app.js`**

Responsible for configuring Express:
- Helmet security middleware.
- CORS configuration.
- JSON request-body parsing.
- HTTP request logging through Morgan.
- Health-check endpoint.
- Authentication, match and provider routes.
- 404 handling for unknown routes.

### Backend Module Structure

```text
server/src/
├── app.js
├── server.js
├── seed.js
│
├── config/
│   └── db.js
│
├── middleware/
│   ├── authMiddleware.js
│   └── chatRateLimiter.js
│
├── models/
│   ├── User.js
│   ├── Match.js
│   ├── Ball.js
│   ├── Prediction.js
│   ├── Chat.js
│   ├── Commentary.js
│   └── Scorecard.js
│
├── routes/
│   ├── authRoutes.js
│   ├── matchRoutes.js
│   └── providerRoutes.js
│
├── services/
│   ├── commentaryPipeline.js
│   ├── commentaryService.js
│   ├── espnCricinfoService.js
│   ├── espnCricinfoSyncService.js
│   ├── matchQAService.js
│   ├── matchSimulator.js
│   ├── moderationService.js
│   ├── predictionScoringService.js
│   ├── predictionService.js
│   ├── providerMatchImportService.js
│   └── providerSyncManager.js
│
└── sockets/
    └── wsHub.js
```

## 5. Database Architecture

MongoDB is used as the persistent database. Mongoose schemas define document structures, relationships, validation rules and indexes.

### Main Collections

| Model | Responsibility |
|---|---|
| User | Stores user information, credentials and roles. |
| Match | Stores match identity, teams, status, provider information and scoreboard state. |
| Ball | Stores individual ball-by-ball delivery records. |
| Prediction | Stores user predictions for specific overs and their scores. |
| Chat | Stores persistent match chat messages. |
| Commentary | Stores commentary associated with individual deliveries. |
| Scorecard | Stores cached external provider scorecard data. |

### Entity Relationships

```mermaid
erDiagram
    USER ||--o{ PREDICTION : makes
    USER ||--o{ CHAT : sends
    MATCH ||--o{ BALL : contains
    MATCH ||--o{ PREDICTION : receives
    MATCH ||--o{ CHAT : contains
    MATCH ||--o{ COMMENTARY : contains
    BALL ||--o{ COMMENTARY : describes

    USER {
        ObjectId _id
        string name
        string email
        string role
    }

    MATCH {
        ObjectId _id
        string matchId
        string homeTeam
        string awayTeam
        string status
        string provider
        number runs
        number wickets
    }

    BALL {
        ObjectId _id
        ObjectId matchId
        number seq
        number totalRuns
        boolean wicket
    }

    PREDICTION {
        ObjectId _id
        ObjectId userId
        ObjectId matchId
        number innings
        number over
        string bucket
        number points
    }

    CHAT {
        ObjectId _id
        ObjectId userId
        ObjectId matchId
        string text
    }

    COMMENTARY {
        ObjectId _id
        ObjectId matchId
        ObjectId ballId
        number seq
        string text
    }
```

### Important Database Design Decisions

**1. Separate Match and Ball collections**

Ball records are stored separately rather than embedding every delivery inside a Match document. This supports independent querying, indexing and pagination of delivery history.

**2. Internal and external match identifiers**

The Match model has an application-level string `matchId` and MongoDB's `_id`. Ball documents reference the Match `_id`, while external provider identifiers are stored separately.

**3. Compound indexes and uniqueness**

Important indexes include:
- Match: unique application-level `matchId`.
- Match: provider and provider match ID uniqueness when the provider ID exists.
- Ball: unique combination of match ID and sequence number.
- Ball: unique provider delivery ID per match when present.
- Prediction: one prediction per user, match, innings and over.
- Commentary: one commentary record per match and delivery sequence.
- Chat: match ID and descending creation time for recent-message retrieval.

These indexes help enforce data integrity and support common query patterns.

## 6. Real-Time Communication Architecture

Krikbuzz uses the `ws` WebSocket library for real-time communication.

The WebSocket server is attached to the same HTTP server used by Express and listens on `/ws`.

### Supported Events

| Event | Purpose |
|---|---|
| `ball` | Sends new ball information. |
| `chat` | Sends new match chat messages. |
| `commentary` | Sends new commentary. |

Each event contains a `type` field and its corresponding data.

### Ball Replay and Reconnection

The WebSocket connection accepts:
- `matchId`: The match being followed.
- `since`: The last ball sequence received by the client.

When a fan connects or reconnects:

1. The backend validates the match ID and sequence number.
2. It identifies the match in MongoDB.
3. It fetches historical balls with sequence numbers greater than `since`.
4. Historical records are fetched in batches of up to 500.
5. Live balls arriving during historical replay are temporarily queued.
6. Queued balls are sorted and sent after historical replay.
7. Normal live broadcasting continues.

This design helps maintain chronological delivery and recover missed ball updates after reconnection.

Chat and commentary are also broadcast to connected clients following the corresponding match.

## 7. Match Data Architecture

Krikbuzz supports two match data sources.

### A. Match Simulator

The simulator provides locally generated match events and supports testing and demonstrating live match functionality without depending on an external cricket data provider.

### B. External Cricket Data Provider

The provider integration uses API.SH's ESPNcricinfo data service.

The backend contains separate provider-related services for:
- Fetching provider data.
- Importing provider matches.
- Synchronizing match information.
- Managing provider synchronization.

Provider synchronization is controlled through the `APISH_SYNC_ENABLED` environment variable.

It remains disabled unless explicitly enabled.

The configured synchronization interval is 120 seconds.

## 8. Authentication and Security

The backend includes authentication middleware and user roles.

The User model supports:
- `fan`
- `admin`

Important security-related implementation choices include:

- JWT-based authentication.
- Password field excluded from normal Mongoose query results using `select: false`.
- Helmet middleware for HTTP security headers.
- CORS restricted to the configured frontend origin.
- Chat rate-limiting middleware.
- Environment variables for database credentials, API keys and authentication secrets.
- Admin authorization for restricted operations.

Passwords must be handled through the authentication logic rather than stored as plaintext.

## 9. Predictions and Leaderboard

The Prediction model stores:
- User reference.
- Match reference.
- Innings and over.
- Predicted run bucket.
- Points awarded.
- Whether the prediction has been scored.

The supported prediction buckets are:

- `0-5`
- `6-10`
- `11+`

A compound unique index prevents the same user from submitting multiple predictions for the same match, innings and over.

Prediction-related services handle prediction processing and scoring.

## 10. AI Integration

Krikbuzz includes AI-related backend services:

- `matchQAService.js`: Match-related AI question-answering functionality.
- `moderationService.js`: Chat moderation functionality.
- Gemini API integration for AI-powered features.

The AI functionality is integrated into the match experience rather than replacing the application's core match data and real-time infrastructure.

## 11. Deployment Architecture

The application is deployed using separate frontend and backend services.

| Component | Hosting |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | MongoDB Atlas |

The frontend communicates with the deployed backend through the configured API URL.

The WebSocket connection uses the deployed backend's secure WebSocket endpoint.

Environment-specific configuration is maintained through environment variables rather than hardcoded credentials.

## 12. Engineering Trade-offs

### REST APIs and WebSockets

REST APIs are used for normal request-response operations. WebSockets are used for events that benefit from server-pushed updates.

This avoids repeatedly polling the backend for every live event.

### Separate Ball Documents

Storing deliveries separately allows sequence-based querying and replay. It also introduces additional database records and requires references to the parent match.

### Flexible Provider Data

Mongoose `Mixed` fields are used for provider-specific structures such as scorecards and cached provider information. This preserves flexibility but provides less schema-level validation for nested data.

### Replay and Event Ordering

Sequence numbers and temporary event queues help prevent live balls from overtaking historical replay during reconnection. The current WebSocket implementation tracks send progress but does not implement application-level delivery acknowledgements.

### External Provider Dependency

The simulator provides an alternative data source when external provider synchronization is disabled or unavailable. External provider integration is configurable to control dependency and API usage.

## 13. Future Improvements

Potential improvements include:
- Application-level WebSocket acknowledgements.
- Stronger WebSocket authentication and subscription authorization.
- More comprehensive automated integration testing.
- Improved monitoring and error tracking.
- Additional caching and query optimization as usage grows.
- More detailed validation for nested external provider data.

---

**Project:** Krikbuzz Live  
**Repository:** https://github.com/amannita0304/Krikbuzz-project  
**Frontend:** https://aman-krikbuzz.vercel.app/  
**Backend Health:** https://krikbuzz-project.onrender.com/api/health
