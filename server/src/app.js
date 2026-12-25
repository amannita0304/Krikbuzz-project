import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import authRoutes from "./routes/authRoutes.js";
import matchRoutes from "./routes/matchRoutes.js";
import providerRoutes from "./routes/providerRoutes.js";




const app = express();

// Security middleware
app.use(helmet());

// Allow frontend requests
app.use(cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true
}));

// Parse JSON request bodies
app.use(express.json());

// Log incoming requests
app.use(morgan("dev"));

// Health API
app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "ok"
    });
});

// Match routes
app.use("/api/matches", matchRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/provider", providerRoutes);



// Handle unknown routes
app.use((req, res) => {
    res.status(404).json({
        message: "Route not found"
    });
});


export default app;