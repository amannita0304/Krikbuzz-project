
import "dotenv/config";
import { getLiveMatches } from "./src/services/espnCricinfoService.js";

try {
    const data = await getLiveMatches();

    const matches = data.matches || [];

    console.log("API.SH connected successfully!");
    console.log("Matches returned:", matches.length);

    matches.slice(0, 10).forEach((match) => {
        console.log({
            id: match.id,
            title: match.title,
            state: match.state,
            status: match.status
        });
    });
} catch (error) {
    console.error("API test failed:", error.message);
}
