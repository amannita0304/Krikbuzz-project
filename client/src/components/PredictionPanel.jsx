
import { useState } from "react";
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

    // Get authentication details from AuthContext
    const { token, isAuthenticated } = useAuth();

    if (!score) return null;

    // Calculate the current over (zero-based).
    const over = Math.floor(score.legalBalls / 6);
    const currentBall = score.legalBalls % 6;

    // Check whether any delivery, including a wide or no-ball,
    // has already started this over.
    const overStarted = balls.some(
        ball =>
            ball.innings === score.innings &&
            ball.over === over
    );

    const isLocked = currentBall > 0 || overStarted;

    const handleSubmit = async () => {
        if (!isAuthenticated || !token) {
            setError("Please log in before submitting a prediction.");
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
                    innings: score.innings,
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
                response.data.message || "Prediction submitted successfully!"
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to submit prediction."
            );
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
                        Predict the total runs in the next over.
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
                {buckets.map(bucket => (
                    <button
                        key={bucket}
                        onClick={() => {
                            setSelectedBucket(bucket);
                            setError("");
                        }}
                        disabled={isLocked || submitted || submitting}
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
