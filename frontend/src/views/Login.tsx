// src/pages/Login.tsx
import { useState } from "react";
import type { FormEvent } from "react";
import { useAuthContext } from "../context/useAuthContext";
import { useNavigate } from "react-router-dom";

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  const { login, isLoginLoading, loginError, clearLoginError } = useAuthContext();

  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await login({ email, password });
      // Only navigate if login succeeds
      navigate('/dashboard');
    } catch {
      // Do nothing here; error is handled by loginError
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen">
      <form
        onSubmit={handleSubmit}
        className="p-6 rounded-2xl shadow-md space-y-4 max-w-md w-full border border-gray-200"
      >
        <h1 className="text-2xl font-semibold">Login</h1>

        {loginError && (
          <div role="alert" className="text-red-500 text-sm mb-2">{loginError}</div>
        )}

        <input
          id="email"
          name="email"
          aria-label="email"
          className="w-full p-2 border rounded-md"
          disabled={isLoginLoading}
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (loginError) clearLoginError();
          }}
          placeholder="Enter your email"
          autoComplete="email"
          required
        />

        <input
          id="password"
          name="password"
          aria-label="password"
          className="w-full p-2 border rounded-md"
          disabled={isLoginLoading}
          type="password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (loginError) clearLoginError();
          }}
          placeholder="Enter your password"
          autoComplete="current-password"
          required
        />

        <button
          type="submit"
          disabled={isLoginLoading}
          className="w-full p-2 bg-blue-500 text-gray-50 font-semibold rounded-md disabled:bg-gray-400 disabled:cursor-auto"
        >
          {isLoginLoading ? "Logging in…" : "Login"}
        </button>

        <p className="text-gray-500">
          Don't have an account? <a href="/register" className="text-blue-500">Register</a>
        </p>
      </form>
    </div>
  );
}
