import "dotenv/config";
import { getMatchCommentary } from "./src/services/espnCricinfoService.js";

try {
    const data = await getMatchCommentary("1543895");

    console.log("Commentary fetched!");
    console.log("Credits used:", data.credits_used);
    console.log("Deliveries:", data.comments?.length);

    console.log("\nLatest deliveries:");

    data.comments?.slice(0, 5).forEach((ball) => {
        console.log({
            id: ball.id,
            innings: ball.inning,
            over: ball.over,
            ball: ball.ball,
            runs: ball.runs,
            wicket: ball.is_wicket,
            score: ball.score,
            commentary: ball.comment
        });
    });
} catch (error) {
    console.error("Commentary test failed:", error.message);
}