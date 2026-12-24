
import { Link, useNavigate } from "react-router-dom";
import { Radio, LogOut, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";

function Navbar() {
    const { user, isAuthenticated, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate("/");
    };

    return (
        <nav className="border-b border-slate-800 bg-[#080d18]">
            <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">

                {/* Logo */}
                <Link to="/" className="flex items-center gap-2">
                    <Radio className="text-green-400" size={28} />

                    <span className="text-xl font-bold tracking-tight">
                        Krik<span className="text-green-400">buzz</span>
                    </span>
                </Link>

                {/* Navigation */}
                <div className="hidden items-center gap-7 text-sm text-slate-300 md:flex">
                    <Link to="/" className="hover:text-green-400">
                        Live Matches
                    </Link>

                    <Link to="/match/prediction-test" className="hover:text-green-400">
                 Predictions
                      </Link>

                     <Link to="/leaderboard" className="hover:text-green-400">
                 Leaderboard
                    </Link>
                </div>

                {/* Authentication */}
                <div className="flex items-center gap-3">
                    {isAuthenticated ? (
                        <>
                            <div className="hidden items-center gap-2 text-sm sm:flex">
                                <User size={17} className="text-green-400" />
                                <span>{user?.name}</span>
                            </div>

                            <button
                                onClick={handleLogout}
                                className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm hover:border-red-400 hover:text-red-400"
                            >
                                <LogOut size={16} />
                                Logout
                            </button>
                        </>
                    ) : (
                        <>
                            <Link
                                to="/login"
                                className="rounded-lg px-3 py-2 text-sm text-slate-300 hover:text-green-400"
                            >
                                Sign In
                            </Link>

                            <Link
                                to="/signup"
                                className="rounded-lg bg-green-500 px-4 py-2 text-sm font-semibold text-black hover:bg-green-400"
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
