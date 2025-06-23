// src/App.tsx
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

import Welcome from "./views/Welcome";
import Login from "./views/Login";
import Register from "./views/Register";
import Dashboard from "./views/Dashboard";

import { ProtectedRoute } from "./components/ProtectedRoute";

function App() {
  return (
    <Router>
      <Routes>
        {/* Public route - home or landing page */}
        <Route path="/" element={<Welcome />} />

        {/* Public routes for authentication */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Protected route for authenticated users */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        {/* Optional fallback for 404 or other routes */}
        {/* <Route path="*" element={<NotFound />} /> */}
      </Routes>
    </Router>
  );
}

export default App;
