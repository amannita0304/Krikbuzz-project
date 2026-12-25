
import { Link, useNavigate } from "react-router-dom";
import { LogOut, Radio, User, Play } from "lucide-react";
import { useAuth } from "../context/useAuth";

function Navbar({
    onStartSimulator,
    simulatorLoading = false,
    connected = false,
    showMatchActions = false,
    canSimulate = false
}) {
    const { user, isAuthenticated, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate("/");
    };

    const navLink =
        "text-sm font-medium text-slate-400 transition-colors hover:text-emerald-400";

    return (
        <nav className="sticky top-0 z-50 border-b border-slate-800/80 bg-[#0A0E17]/95 backdrop-blur-xl">
            <div className="mx-auto flex min-h-[64px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">

                <Link to="/" className="flex shrink-0 items-center gap-2">
                    <Radio size={21} className="text-emerald-400" />

                    <span className="text-lg font-extrabold tracking-tight text-white">
                        Krik<span className="text-emerald-400">buzz</span>
                    </span>
                </Link>

                <div className="hidden items-center gap-7 md:flex">
                    <Link to="/" className={navLink}>
                        Live Matches
                    </Link>

                    <Link to="/predictions" className={navLink}>
                        Predictions
                    </Link>

                    <Link to="/leaderboard" className={navLink}>
                        Leaderboard
                    </Link>
                </div>

                <div className="flex shrink-0 items-center gap-3">

                    {showMatchActions && (
                        <>
                            {canSimulate && (
                                <button
                                    type="button"
                                    onClick={onStartSimulator}
                                    disabled={simulatorLoading}
                                    className="hidden items-center gap-2 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50 sm:flex"
                                >
                                    <Play size={14} />
                                    {simulatorLoading
                                        ? "Starting..."
                                        : "Start Simulator"}
                                </button>
                            )}

                            <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                                <span
                                    className={`h-2 w-2 rounded-full ${
                                        connected
                                            ? "bg-emerald-400 shadow-[0_0_8px_#10B981]"
                                            : "bg-red-400"
                                    }`}
                                />

                                <span className="hidden sm:inline">
                                    {connected ? "Live Connected" : "Reconnecting"}
                                </span>
                            </div>
                        </>
                    )}

                    {isAuthenticated ? (
                        <>
                            <div className="hidden items-center gap-2 text-sm text-slate-300 sm:flex">
                                <User size={16} className="text-emerald-400" />
                                <span className="max-w-[100px] truncate">
                                    {user?.name}
                                </span>
                            </div>

                            <button
                                type="button"
                                onClick={handleLogout}
                                className="flex items-center gap-1.5 rounded-lg border border-slate-800 px-2.5 py-2 text-xs font-medium text-slate-400 transition hover:border-red-500/50 hover:text-red-400 sm:px-3 sm:text-sm"
                            >
                                <LogOut size={15} />
                                <span className="hidden sm:inline">
                                    Logout
                                </span>
                            </button>
                        </>
                    ) : (
                        <>
                            <Link
                                to="/login"
                                className="text-sm font-medium text-slate-400 transition hover:text-emerald-400"
                            >
                                Sign In
                            </Link>

                            <Link
                                to="/signup"
                                className="rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 sm:text-sm"
                            >
                                Sign Up
                            </Link>
                        </>
                    )}
                </div>
            </div>
        </nav>
    );
}

export default Navbar;
