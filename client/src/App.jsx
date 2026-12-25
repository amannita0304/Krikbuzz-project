
import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import HomePage from "./pages/HomePage";
import MatchPage from "./pages/MatchPage";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Leaderboard from "./pages/Leaderboard";
import Predictions from "./pages/Predictions";

function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<HomePage />} />

                <Route
                    path="/match/provider/:providerMatchId"
                    element={<MatchPage />}
                />

                <Route
                    path="/match/:matchId"
                    element={<MatchPage />}
                />

                <Route
                    path="/predictions"
                    element={<Predictions />}
                />

                <Route
                    path="/leaderboard"
                    element={<Leaderboard />}
                />

                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Signup />} />

                <Route
                    path="*"
                    element={<Navigate to="/" replace />}
                />
            </Routes>
        </BrowserRouter>
    );
}

export default App;
