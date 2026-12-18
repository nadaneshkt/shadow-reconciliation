import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthContext } from "../context/useAuthContext";

export default function Register() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'analyst' | 'manager' | 'auditor'>('analyst');
  
  const { register, isRegisterLoading } = useAuthContext();
  const navigate = useNavigate();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    register(
      { email, password, full_name: fullName, role },
      { onSuccess: () => navigate('/dashboard') }
    );
  };

  return (
    <div className="flex items-center justify-center min-h-screen">
      <form
        onSubmit={handleSubmit}
        className="p-6 rounded-2xl shadow-md space-y-4 max-w-md w-full border border-gray-200"
      >
        <h1 className="text-2xl font-semibold">Register</h1>

        <input
          id="fullName"
          name="fullName"
          aria-label="full name"
          className="w-full p-2 border rounded-md"
          disabled={isRegisterLoading}
          type="text"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Enter your full name"
          autoComplete="name"
          required
        />

        <input
          id="email"
          name="email"
          aria-label="email"
          className="w-full p-2 border rounded-md"
          disabled={isRegisterLoading}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your email"
          autoComplete="email"
          required
        />

        <input
          id="password"
          name="password"
          aria-label="password"
          className="w-full p-2 border rounded-md"
          disabled={isRegisterLoading}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter your password"
          autoComplete="new-password"
          required
        />

        <select
          id="role"
          name="role"
          aria-label="role"
          className="w-full p-2 border rounded-md"
          disabled={isRegisterLoading}
          value={role}
          onChange={(e) => setRole(e.target.value as 'analyst' | 'manager' | 'auditor')}
          autoComplete="off"
          required
        >
          <option value="analyst">Analyst</option>
          <option value="manager">Manager</option>
          <option value="auditor">Auditor</option>
        </select>

        <button
          type="submit"
          disabled={isRegisterLoading}
          className="w-full p-2 bg-blue-500 text-gray-50 font-semibold rounded-md disabled:bg-gray-400 disabled:cursor-auto">
          {isRegisterLoading ? "Creating…" : "Register"}
        </button>

        <p className="text-gray-500">
          Already have an account? <a href="/login" className="text-blue-500">Login</a>
        </p>
      </form>
    </div>
  );
}

