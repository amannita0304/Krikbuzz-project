const BallFeed = ({ balls }) => {
    return (
        <div className="rounded-2xl border border-slate-800 bg-[#111b2e] p-5">

            <h2 className="mb-5 text-lg font-semibold">
                Ball-by-Ball Commentary
            </h2>

            {balls.length === 0 && (
                <p className="text-sm text-slate-400">
                    Waiting for the first delivery...
                </p>
            )}

            <div className="space-y-3">
                {balls.map((ball) => (
                    <div
                        key={ball.seq}
                        className="flex items-center gap-4 border-b border-slate-800 pb-3"
                    >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-800 font-bold text-green-400">
                            {ball.wicket ? "W" : ball.totalRuns}
                        </div>

                        <div>
                            <p className="text-sm font-medium">
                                Over {ball.over}.{ball.ballNumber}
                            </p>

                            <p className="text-sm text-slate-400">
                                {ball.commentary}
                            </p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default BallFeed;