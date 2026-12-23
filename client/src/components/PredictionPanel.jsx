
import { useEffect, useState } from "react";
import { CheckCircle, Lock, Trophy } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";

const buckets = ["0-5", "6-10", "11+"];

const PredictionPanel = ({ matchId, score, balls = [] }) => {
    const [selectedBucket, setSelectedBucket] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [submitted, setSubmitted] = useState(false);
    const [serverLocked, setServerLocked] = useState(false);

    const { token, isAuthenticated } = useAuth();

    // Derive the target over from the number of legal deliveries.
    const innings = score?.innings ?? 1;
    const legalBalls = Number(score?.legalBalls ?? 0);
    const over = Math.floor(legalBalls / 6);
    const currentBall = legalBalls % 6;

    // Reset prediction state whenever the target over changes.
    useEffect(() => {
        setSelectedBucket("");
        setMessage("");
        setError("");
        setSubmitted(false);
        setServerLocked(false);
    }, [matchId, innings, over]);

    if (!score) return null;

    // A delivery of any type starts the over, including wides and no-balls.
    const overStarted = balls.some(
        (ball) =>
            Number(ball.innings) === Number(innings) &&
            Number(ball.over) === over
    );

    const isLocked =
        currentBall > 0 ||
        overStarted ||
        serverLocked;

    const handleSubmit = async () => {
        if (!isAuthenticated || !token) {
            setError("Please log in before submitting a prediction.");
            return;
        }

        if (isLocked) {
            setServerLocked(true);
            setError("This over has already started. Predictions are locked.");
            return;
        }

        if (!selectedBucket) {
            setError("Please select a runs bucket.");
            return;
        }

        try {
            setSubmitting(true);
            setError("");
            setMessage("");

            const response = await api.post(
                `/matches/${matchId}/predictions`,
                {
                    innings,
                    over,
                    bucket: selectedBucket
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            setSubmitted(true);
            setMessage(
                response.data.message ||
                "Prediction submitted successfully!"
            );
        } catch (err) {
            const serverMessage =
                err.response?.data?.message ||
                "Unable to submit prediction.";

            setError(serverMessage);

            if (
                err.response?.status === 400 &&
                serverMessage.toLowerCase().includes("locked")
            ) {
                setServerLocked(true);
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <section className="rounded-2xl border border-slate-700 bg-slate-900 p-5">
            <div className="mb-4 flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-bold text-white">
                        Over Prediction
                    </h2>

                    <p className="mt-1 text-sm text-slate-400">
                        Predict the total runs in the upcoming over.
                    </p>
                </div>

                <Trophy className="text-yellow-400" size={24} />
            </div>

            <div className="mb-4 rounded-xl bg-slate-800 p-3">
                <p className="text-sm text-slate-400">
                    Target over
                </p>

                <p className="text-xl font-bold text-white">
                    Over {over + 1}
                </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
                {buckets.map((bucket) => (
                    <button
                        key={bucket}
                        type="button"
                        onClick={() => {
                            setSelectedBucket(bucket);
                            setError("");
                        }}
                        disabled={
                            isLocked ||
                            submitted ||
                            submitting
                        }
                        className={`rounded-xl border p-3 font-semibold transition ${
                            selectedBucket === bucket
                                ? "border-blue-400 bg-blue-500/20 text-blue-300"
                                : "border-slate-700 bg-slate-800 text-white hover:border-slate-500"
                        } disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                        {bucket}
                    </button>
                ))}
            </div>

            {isLocked && (
                <p className="mt-4 flex items-center gap-2 text-sm text-orange-400">
                    <Lock size={16} />
                    This over has started. Predictions are locked.
                </p>
            )}

            {!isLocked && !submitted && (
                <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={submitting || !selectedBucket}
                    className="mt-4 w-full rounded-xl bg-blue-600 py-3 font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {submitting ? "Submitting..." : "Submit Prediction"}
                </button>
            )}

            {submitted && (
                <p className="mt-4 flex items-center gap-2 text-sm text-green-400">
                    <CheckCircle size={18} />
                    {message}
                </p>
            )}

            {error && (
                <p className="mt-3 text-sm text-red-400">
                    {error}
                </p>
            )}

            <p className="mt-4 text-xs text-slate-500">
                Exact prediction: 10 points · Adjacent bucket: 3 points
            </p>
        </section>
    );
};

export default PredictionPanel;
