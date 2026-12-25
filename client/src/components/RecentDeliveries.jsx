
const RecentDeliveries = ({ balls = [] }) => {
    const recentBalls = [...balls].slice(0, 6).reverse();

    const getOutcome = (ball) => {
        if (ball.wicket) {
            return {
                label: "W",
                style: "bg-red-500/15 text-red-400 border-red-500/30"
            };
        }

        if (ball.extraType === "wide") {
            return {
                label: "Wd",
                style: "bg-amber-500/10 text-amber-400 border-amber-500/20"
            };
        }

        if (ball.extraType === "no-ball") {
            return {
                label: "Nb",
                style: "bg-amber-500/10 text-amber-400 border-amber-500/20"
            };
        }

        if (ball.totalRuns === 6) {
            return {
                label: "6",
                style: "bg-emerald-500 text-slate-950 border-emerald-400"
            };
        }

        if (ball.totalRuns === 4) {
            return {
                label: "4",
                style: "bg-blue-500/15 text-blue-400 border-blue-500/30"
            };
        }

        if (ball.totalRuns === 0) {
            return {
                label: "•",
                style: "bg-slate-800 text-slate-400 border-slate-700"
            };
        }

        return {
            label: String(ball.totalRuns),
            style: "bg-slate-800 text-slate-200 border-slate-700"
        };
    };

    return (
        <section className="rounded-2xl border border-slate-800/80 bg-[#131A29] p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                    Recent Deliveries
                </h2>

                <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                    Latest 6
                </span>
            </div>

            {recentBalls.length === 0 ? (
                <p className="py-2 text-xs text-slate-500">
                    Waiting for deliveries...
                </p>
            ) : (
                <div className="flex flex-wrap items-center gap-3">
                    {recentBalls.map((ball) => {
                        const outcome = getOutcome(ball);

                        return (
                            <div
                                key={ball.seq}
                                className="flex flex-col items-center gap-1.5"
                                title={`${ball.over + 1}.${ball.ballNumber}`}
                            >
                                <div
                                    className={`flex h-9 w-9 items-center justify-center rounded-full border text-xs font-bold ${outcome.style}`}
                                >
                                    {outcome.label}
                                </div>

                                <span className="text-[9px] tabular-nums text-slate-500">
                                    {ball.over + 1}.{ball.ballNumber}
                                </span>
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
};

export default RecentDeliveries;
