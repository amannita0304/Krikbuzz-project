
const CommentaryPanel = ({ commentaries = [] }) => {
    const getCommentaryStyle = (text = "") => {
        const lowerText = text.toLowerCase();

        if (
            /\b(six|four|boundary|maximum)\b/.test(lowerText)
        ) {
            return {
                label: "BOUNDARY",
                color: "text-emerald-400",
                dot: "bg-emerald-400"
            };
        }

        if (
            /\b(wicket|dismissed|bowled|caught|run out|lbw)\b/.test(lowerText)
        ) {
            return {
                label: "WICKET",
                color: "text-red-400",
                dot: "bg-red-400"
            };
        }

        return {
            label: "COMMENTARY",
            color: "text-slate-500",
            dot: "bg-slate-500"
        };
    };

    return (
        <div>
            {commentaries.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-800 bg-slate-900 text-xl">
                        🏏
                    </div>

                    <p className="mt-4 text-sm font-semibold text-slate-300">
                        Waiting for commentary
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                        AI insights will appear after the next delivery.
                    </p>
                </div>
            ) : (
                <div className="max-h-[620px] space-y-0 overflow-y-auto">
                    {commentaries.map((item, index) => {
                        const style = getCommentaryStyle(item.text);

                        return (
                            <article
                                key={
                                    item._id ||
                                    `${item.innings}-${item.over}-${item.ballNumber}-${index}`
                                }
                                className="flex gap-4 border-b border-slate-800/70 py-4 last:border-0"
                            >
                                {/* Delivery number */}
                                <div className="w-12 shrink-0 pt-0.5">
                                    <span className="text-sm font-bold tabular-nums text-slate-300">
                                        {item.over + 1}.{item.ballNumber}
                                    </span>

                                    <p className="mt-1 text-[9px] uppercase tracking-wider text-slate-600">
                                        Innings {item.innings}
                                    </p>
                                </div>

                                {/* Commentary content */}
                                <div className="min-w-0 flex-1">
                                    <div className="mb-2 flex items-center gap-2">
                                        <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />

                                        <span className={`text-[9px] font-bold tracking-[0.15em] ${style.color}`}>
                                            {style.label}
                                        </span>
                                    </div>

                                    <p className="text-sm leading-6 text-slate-300">
                                        {item.text}
                                    </p>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default CommentaryPanel;
