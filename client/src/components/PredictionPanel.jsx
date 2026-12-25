
import { useState } from "react";
import { CheckCircle, Lock, Trophy } from "lucide-react";
import { useAuth } from "../context/useAuth";
import api from "../services/api";

const buckets = ["0-5", "6-10", "11+"];

const PredictionPanel = ({ matchId, score, balls = [] }) => {
    if (!score) return null;

    const innings = score.innings ?? 1;
    const legalBalls = Number(score.legalBalls ?? 0);
    const over = Math.floor(legalBalls / 6);

    // A new target automatically resets the panel's local state.
    const predictionKey = `${matchId}-${innings}-${over}`;

    return (
        <PredictionPanelContent
            key={predictionKey}
            matchId={matchId}
            balls={balls}
            innings={innings}
            over={over}
            legalBalls={legalBalls}
        />
    );
};

const PredictionPanelContent = ({
    matchId,
    balls,
    innings,
    over,
    legalBalls
}) => {
    const [selectedBucket, setSelectedBucket] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [submitted, setSubmitted] = useState(false);
    const [serverLocked, setServerLocked] = useState(false);

    const { token, isAuthenticated } = useAuth();

    const currentBall = legalBalls % 6;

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
        <section className="rounded-2xl border border-slate-800/80 bg-[#131A29] p-4 sm:p-5">
            {/* Header */}
            <div className="mb-5 flex items-center justify-between">
                <div>
                    <h2 className="text-sm font-semibold text-white">
                        Over Prediction
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                        Predict the total runs in the upcoming over.
                    </p>
                </div>

                <Trophy size={20} className="text-emerald-400" />
            </div>

            {/* Target over */}
            <div className="mb-5 flex items-center justify-between rounded-xl border border-slate-800 bg-[#0F1725] px-4 py-3">
                <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Target Over
                    </p>

                    <p className="mt-1 text-lg font-bold text-white">
                        Over {over + 1}
                    </p>
                </div>

                {isLocked ? (
                    <span className="flex items-center gap-1.5 text-xs font-medium text-amber-400">
                        <Lock size={14} />
                        Locked
                    </span>
                ) : (
                    <span className="text-xs font-medium text-emerald-400">
                        Open
                    </span>
                )}
            </div>

            {/* Buckets */}
            <p className="mb-3 text-xs font-medium text-slate-400">
                Select your runs prediction
            </p>

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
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
                        className={`rounded-xl border px-2 py-3 text-sm font-bold transition ${
                            selectedBucket === bucket
                                ? "border-emerald-400 bg-emerald-500/15 text-emerald-400"
                                : "border-slate-700 bg-[#0F1725] text-slate-300 hover:border-slate-500"
                        } disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                        {bucket}
                    </button>
                ))}
            </div>

            {/* Lock status */}
            {isLocked && (
                <p className="mt-4 flex items-center gap-2 text-xs text-amber-400">
                    <Lock size={14} />
                    This over has started. Predictions are locked.
                </p>
            )}

            {/* Submit */}
            {!isLocked && !submitted && (
                <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={submitting || !selectedBucket}
                    className="mt-5 w-full rounded-xl bg-emerald-500 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                    {submitting ? "Submitting..." : "Submit Prediction"}
                </button>
            )}

            {/* Success */}
            {submitted && (
                <p className="mt-4 flex items-center gap-2 text-xs text-emerald-400">
                    <CheckCircle size={16} />
                    {message}
                </p>
            )}

            {/* Error */}
            {error && (
                <p className="mt-3 text-xs text-red-400">
                    {error}
                </p>
            )}

            {/* Scoring info */}
            <div className="mt-5 border-t border-slate-800 pt-4">
                <p className="text-[11px] leading-5 text-slate-500">
                    Exact prediction:{" "}
                    <span className="font-semibold text-emerald-400">
                        10 points
                    </span>
                    {" "}· Adjacent bucket:{" "}
                    <span className="font-semibold text-slate-300">
                        3 points
                    </span>
                </p>
            </div>
        </section>
    );
};

export default PredictionPanel;
