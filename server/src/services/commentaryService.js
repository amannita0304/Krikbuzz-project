
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const generateCommentary = async (ball, match, overRuns = null) => {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
        throw new Error("GEMINI_API_KEY is missing.");
    }

    const ai = new GoogleGenAI({ apiKey });

    const totalScore = `${match.runs}/${match.wickets}`;
    const overs = `${match.currentOver}.${match.currentBall}`;

    
const prompt = `
You are a professional cricket commentator.

Your job is to describe ONLY what the supplied cricket data confirms.

Match:
- Teams: ${match.homeTeam} vs ${match.awayTeam}
- Current score: ${totalScore}
- Overs: ${overs}
- Innings: ${ball.innings}

Delivery:
- Batter: ${ball.batter || "Unknown"}
- Bowler: ${ball.bowler || "Unknown"}
- Batsman runs: ${ball.batsmanRuns}
- Extras: ${ball.extras}
- Total runs: ${ball.totalRuns}
- Extra type: ${ball.extraType}
- Wicket: ${ball.wicket ? "Yes" : "No"}
- Wicket type: ${ball.wicketType || "Unknown"}
- Current over runs: ${overRuns ?? "Unknown"}

STRICT RULES:
1. Write exactly one short commentary sentence.
2. Maximum 25 words.
3. Mention only facts explicitly supported by the data.
4. Never invent shots, player movements, ball trajectory, field positions or emotions.
5. Never describe a boundary unless batsman runs are exactly 4 or 6.
6. If batsman runs are 4, say the batter scores four.
7. If batsman runs are 6, say the batter scores six.
8. If wicket is Yes, mention the wicket without inventing dismissal details.
9. Distinguish batsman runs from extras.
10. Never invent player names or score changes.
11. Return commentary text only.
`

    const response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: prompt,
        config: {
            temperature: 0.2
        }
    });

    const commentary = response.text?.trim();

    if (!commentary) {
        throw new Error("Gemini returned empty commentary.");
    }

    return commentary.slice(0, 500);
};

export default generateCommentary;
