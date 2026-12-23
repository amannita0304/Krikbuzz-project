
import {
    BrowserRouter,
    Routes,
    Route
} from "react-router-dom";

import Navbar from "./components/Navbar";
import Scoreboard from "./components/Scoreboard";
import BallFeed from "./components/BallFeed";
import RecentDeliveries from "./components/RecentDeliveries";
import PredictionPanel from "./components/PredictionPanel";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import useLiveMatch from "./hooks/useLiveMatch";

function MatchPage() {
    const {
        score,
        balls,
        connected,
        loading,
        error
    } = useLiveMatch("demo");

    return (
        <div className="min-h-screen bg-[#080d18] text-white">
            <Navbar />

            <main className="mx-auto max-w-7xl px-5 py-10">
                <div className="mb-8">
                    <p className="text-sm font-semibold uppercase tracking-widest text-green-400">
                        Match Centre
                    </p>

                    <h1 className="mt-2 text-3xl font-bold">
                        Follow Every Ball.
                    </h1>

                    <p className="mt-2 text-slate-400">
                        Every moment. Every run. Every wicket.
                    </p>
                </div>

                {loading ? (
                    <p className="text-slate-400">Loading match...</p>
                ) : error ? (
                    <p className="text-red-400">{error}</p>
                ) : (
                    <div className="space-y-6">
                        <Scoreboard score={score} connected={connected} />

                        <RecentDeliveries balls={balls} />

                        <PredictionPanel
                            matchId="demo"
                            score={score}
                            balls={balls}
                        />

                        <BallFeed balls={balls} />
                    </div>
                )}
            </main>
        </div>
    );
}

function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<MatchPage />} />
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />
            </Routes>
        </BrowserRouter>
    );
}

export default App;
