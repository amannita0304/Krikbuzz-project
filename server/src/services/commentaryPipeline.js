import Commentary from "../models/Commentary.js";
import generateCommentary from "./commentaryService.js";

export const generateAndSaveCommentary = async (ball, match,broadcastCommentary) => {
    try {
        const text = await generateCommentary(ball, match);

        const commentary = await Commentary.create({


            matchId: ball.matchId,
            ballId: ball._id,
            seq: ball.seq,
            innings: ball.innings,
            over: ball.over,
            ballNumber: ball.ballNumber,

            text
            
        });

        if (broadcastCommentary) {
    broadcastCommentary(match.matchId, commentary);}

        console.log(
            `AI commentary generated for delivery ${ball.seq}: ${text}`
        );

        return commentary;

    } catch (error) {
        console.error(
            `AI commentary failed for delivery ${ball.seq}:`,
            error.message
        );

        return null;
    }
};