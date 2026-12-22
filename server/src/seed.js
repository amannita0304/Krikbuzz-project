
import dotenv from "dotenv";
dotenv.config();

import connectDB from "./config/db.js";

import User from "./models/User.js";
import Match from "./models/Match.js";

import bcrypt from "bcryptjs";

const seedDatabase = async () => {
    try {
        await connectDB();

        // 1. Create demo match if it doesn't exist
        let match = await Match.findOne({ matchId: "demo" });

        if (!match) {
            match = await Match.create({
                matchId: "demo",
                homeTeam: "India",
                awayTeam: "Australia",
                status: "live",
                currentInnings: 1,
                currentOver: 0,
                currentBall: 0,
                runs: 0,
                wickets: 0,
                legalBalls: 0
            });

            console.log("Demo match created!");
        } else {
            console.log("Demo match already exists!");
        }

        // 2. Create admin account if it doesn't exist
        const email = process.env.ADMIN_EMAIL;
        const password = process.env.ADMIN_PASSWORD;
        const name = process.env.ADMIN_NAME || "Krikbuzz Admin";

        if (!email || !password) {
            throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD are required");
        }

        let admin = await User.findOne({ email });

        if (!admin) {
            const hashedPassword = await bcrypt.hash(password, 12);

            admin = await User.create({
                name,
                email,
                password: hashedPassword,
                role: "admin"
            });

            console.log("Admin account created!");
        } else {
            console.log("Admin account already exists!");
        }

        // 3. Verify models
        const matchCount = await Match.countDocuments();
        const userCount = await User.countDocuments();

        console.log("\nDatabase verification:");
        console.log("Matches:", matchCount);
        console.log("Users:", userCount);
        console.log("Demo match ID:", match.matchId);
        console.log("Admin role:", admin.role);

    } catch (error) {
        console.error("Seeding failed:", error.message);
        process.exitCode = 1;
    } finally {
        const mongoose = await import("mongoose");
        await mongoose.default.disconnect();
    }
};

seedDatabase();
