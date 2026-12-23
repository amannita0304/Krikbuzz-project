const RecentDeliveries = ({ balls }) => {
    const recentBalls = [...balls].slice(0, 6).reverse();

    const getLabel = (ball) => {
        if (ball.wicket) return "W";
        if (ball.extraType === "wide") return "Wd";
        if (ball.extraType === "no-ball") return "Nb";
        return ball.totalRuns;
    };

    return (
        <div className="rounded-2xl border border-slate-800 bg-[#111b2e] p-5">
            <h2 className="mb-4 font-semibold">
                Recent Deliveries
            </h2>

            <div className="flex gap-3">
                {recentBalls.map((ball) => (
                    <div
                        key={ball.seq}
                        className={`flex h-11 w-11 items-center justify-center rounded-full font-bold ${
                            ball.wicket
                                ? "bg-red-600"
                                : ball.totalRuns === 4
                                ? "bg-blue-600"
                                : ball.totalRuns === 6
                                ? "bg-green-600"
                                : "bg-slate-700"
                        }`}
                    >
                        {getLabel(ball)}
                    </div>
                ))}
            </div>
        </div>
    );
};

export default RecentDeliveries;