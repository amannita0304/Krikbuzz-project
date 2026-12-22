import { Radio, Trophy } from "lucide-react";

const Navbar = () => {
    return (
        <nav className="border-b border-slate-800 bg-[#0b1220] px-6 py-4">
            <div className="mx-auto flex max-w-7xl items-center justify-between">

                <div className="flex items-center gap-2">
                    <Radio className="text-green-400" size={25} />

                    <h1 className="text-2xl font-bold tracking-tight">
                        Krik<span className="text-green-400">buzz</span>
                    </h1>
                </div>

                <div className="hidden items-center gap-8 text-sm text-slate-300 md:flex">
                    <a href="#" className="text-green-400">Live Matches</a>
                    <a href="#" className="hover:text-white">Predictions</a>
                    <a href="#" className="hover:text-white">Leaderboard</a>
                </div>

                <button className="flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-sm hover:bg-slate-700">
                    <Trophy size={16} />
                    Sign In
                </button>

            </div>
        </nav>
    );
};

export default Navbar;