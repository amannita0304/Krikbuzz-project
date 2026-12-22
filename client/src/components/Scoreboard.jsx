import { Radio } from "lucide-react";

const Scoreboard = ({ score, connected }) => {
    if (!score) return null;

    return (
        <div className="rounded-2xl border border-slate-800 bg-[#111b2e] p-6">

            <div className="mb-6 flex items-center justify-between">
                <span className="text-sm text-slate-400">
                    INDIA vs AUSTRALIA
                </span>

                <span className="flex items-center gap-2 text-sm">
                    <span className={`h-2 w-2 rounded-full ${
                        connected ? "bg-green-400" : "bg-red-400"
                    }`} />

                    {connected ? "LIVE" : "DISCONNECTED"}
                </span>
            </div>

            <div className="text-center">

                <h2 className="text-2xl font-bold">
                    {score.homeTeam} vs {score.awayTeam}
                </h2>

                <div className="my-5 text-5xl font-bold tracking-tight">
                    {score.runs}/{score.wickets}
                </div>

                <p className="text-slate-400">
                    {score.overs} Overs
                </p>

                <div className="mt-7 grid grid-cols-2 gap-4 border-t border-slate-700 pt-5">

                    <div>
                        <p className="text-sm text-slate-400">
                            Run Rate
                        </p>

                        <p className="mt-1 text-xl font-semibold">
                            {score.runRate}
                        </p>
                    </div>

                    <div>
                        <p className="text-sm text-slate-400">
                            Innings
                        </p>

                        <p className="mt-1 text-xl font-semibold">
                            {score.innings}
                        </p>
                    </div>

                </div>
            </div>
        </div>
    );
};

export default Scoreboard;