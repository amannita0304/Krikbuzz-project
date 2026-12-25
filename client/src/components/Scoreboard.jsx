
const Scoreboard = ({ score, connected }) => {
    if (!score) return null;

    return (
        <section className="border-b border-slate-800/80 pb-6">
            {/* Match label */}
            <div className="mb-3 flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">
                    Krikbuzz Live
                </span>

                <span className="h-1 w-1 rounded-full bg-slate-600" />

                <span className="text-xs text-slate-500">
                    Innings {score.innings}
                </span>
            </div>

            {/* Teams and live status */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="min-w-0 text-lg font-bold tracking-tight text-white sm:text-2xl">
                    {score.homeTeam}
                    <span className="mx-2 font-normal text-slate-600">
                        vs
                    </span>
                    {score.awayTeam}
                </h1>

                <div className="flex items-center gap-2 rounded-full border border-slate-800 px-3 py-1.5">
                    <span
                        className={`h-2 w-2 rounded-full ${
                            connected
                                ? "animate-pulse bg-emerald-400"
                                : "bg-red-400"
                        }`}
                    />

                    <span
                        className={`text-[10px] font-bold uppercase tracking-wider ${
                            connected ? "text-emerald-400" : "text-red-400"
                        }`}
                    >
                        {connected ? "Live" : "Disconnected"}
                    </span>
                </div>
            </div>

            {/* Score */}
            <div className="mt-5 flex flex-wrap items-end gap-x-4 gap-y-2">
                <div className="flex items-baseline gap-3">
                    <span className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
                        {score.runs}/{score.wickets}
                    </span>

                    <span className="text-sm font-medium text-slate-400">
                        ({score.overs} ov)
                    </span>
                </div>
            </div>

            {/* Match metadata */}
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                <div className="flex items-center gap-2">
                    <span className="text-slate-500">CRR</span>
                    <span className="font-semibold tabular-nums text-slate-200">
                        {score.runRate}
                    </span>
                </div>

                <span className="hidden h-3 w-px bg-slate-800 sm:block" />

                <div className="flex items-center gap-2">
                    <span className="text-slate-500">Innings</span>
                    <span className="font-semibold text-slate-200">
                        {score.innings}
                    </span>
                </div>
            </div>
        </section>
    );
};

export default Scoreboard;
