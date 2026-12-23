
import dotenv from "dotenv";
import dns from "node:dns";
import mongoose from "mongoose";
import Match from "./src/models/Match.js";

// Load environment variables
dotenv.config();

// Use the same DNS servers as your backend
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const createTestMatch = async () => {
    try {
        console.log("Connecting to MongoDB...");

        await mongoose.connect(process.env.MONGO_URI, {
            serverSelectionTimeoutMS: 10000
        });

        console.log(
            `MongoDB Connected: ${mongoose.connection.host}`
        );

        const existing = await Match.findOne({
            matchId: "prediction-test"
        });

        if (existing) {
            console.log("Test match already exists.");
            console.log("Match ID:", existing.matchId);
            return;
        }

        const match = await Match.create({
            matchId: "prediction-test",
            homeTeam: "India",
            awayTeam: "Australia",
            status: "live",
            provider: "simulator",
            currentInnings: 1,
            currentOver: 0,
            currentBall: 0,
            runs: 0,
            wickets: 0,
            legalBalls: 0,
            lastSeq: 0
        });

        console.log("Test match created successfully!");
        console.log("Match ID:", match.matchId);

    } catch (error) {
        console.error("Error:", error.message);

    } finally {
        await mongoose.disconnect();
        console.log("MongoDB connection closed.");
    }
};

createTestMatch();
