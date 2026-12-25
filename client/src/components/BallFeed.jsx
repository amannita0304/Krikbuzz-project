
const BallFeed = ({ balls = [] }) => {
    const getOutcome = (ball) => {
        if (ball.wicket) {
            return {
                label: "W",
                style: "bg-red-500/15 text-red-400 border-red-500/30"
            };
        }

        if (ball.extraType === "no-ball") {
            return {
                label: "NB",
                style: "bg-amber-500/10 text-amber-400 border-amber-500/30"
            };
        }

        if (ball.extraType === "wide") {
            return {
                label: "WD",
                style: "bg-amber-500/10 text-amber-400 border-amber-500/30"
            };
        }

        if (ball.extraType === "bye") {
            return {
                label: `${ball.totalRuns}B`,
                style: "bg-cyan-500/10 text-cyan-400 border-cyan-500/30"
            };
        }

        if (ball.extraType === "leg-bye") {
            return {
                label: `${ball.totalRuns}LB`,
                style: "bg-cyan-500/10 text-cyan-400 border-cyan-500/30"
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

    const overGroups = Object.values(
        balls.reduce((groups, ball) => {
            const key = `${ball.innings}-${ball.over}`;

            if (!groups[key]) {
                groups[key] = {
                    innings: ball.innings,
                    over: ball.over,
                    balls: []
                };
            }

            groups[key].balls.push(ball);
            return groups;
        }, {})
    ).sort((a, b) => {
        if (a.innings !== b.innings) {
            return b.innings - a.innings;
        }

        return b.over - a.over;
    });

    if (overGroups.length === 0) {
        return (
            <p className="py-8 text-center text-sm text-slate-500">
                Waiting for the first delivery...
            </p>
        );
    }

    return (
        <div className="space-y-5">
            {overGroups.map((group) => {
                const overRuns = group.balls.reduce(
                    (sum, ball) => sum + ball.totalRuns,
                    0
                );

                const sortedBalls = [...group.balls].sort(
                    (a, b) => a.seq - b.seq
                );

                return (
                    <div
                        key={`${group.innings}-${group.over}`}
                        className="border-b border-slate-800/80 pb-4 last:border-0 last:pb-0"
                    >
                        <div className="mb-3 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-200">
                                    Over {group.over + 1}
                                </span>

                                <span className="text-[10px] text-slate-500">
                                    Innings {group.innings}
                                </span>
                            </div>

                            <span className="text-xs font-semibold text-emerald-400">
                                {overRuns} runs
                            </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            {sortedBalls.map((ball) => {
                                const outcome = getOutcome(ball);

                                return (
                                    <div
                                        key={ball.seq}
                                        className="flex w-10 flex-col items-center gap-1.5"
                                    >
                                        <span className="text-[9px] tabular-nums text-slate-500">
                                            {ball.over + 1}.{ball.ballNumber}
                                        </span>

                                        <div
                                            className={`flex h-9 w-9 items-center justify-center rounded-full border text-xs font-bold ${outcome.style}`}
                                            title={`Innings ${ball.innings}, ${ball.over + 1}.${ball.ballNumber}`}
                                        >
                                            {outcome.label}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                );
            })}
        </div>
    );
};

export default BallFeed;
