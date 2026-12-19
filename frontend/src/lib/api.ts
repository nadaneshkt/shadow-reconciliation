// src/lib/api.ts
import axios from "axios";

const api = axios.create({ baseURL: "http://localhost:8000" });

// Attach Auth bearer if available
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Handle Unauthorized responses (typically 401).
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl: string = error.config?.url ?? "";
    // A 401 from the login endpoint means bad credentials, not an expired
    // session. Let the caller handle it without reloading the page (which
    // would wipe the login error message from React state).
    const isLoginRequest = requestUrl === "/login" || requestUrl.endsWith("/login");

    if (error.response?.status === 401 && !isLoginRequest) {
      localStorage.removeItem("token");

      // Redirect to login without reloading if already there
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }

      console.warn("Session expired, please login again.");
    }
    return Promise.reject(error);
  }
);

// Types for API responses
export interface AuthResponse {
  access_token: string;
  token_type: string;
}

export interface Credentials {
  email: string;
  password: string;
}

export interface RegisterCredentials {
  email: string;
  password: string;
  full_name: string;
  role: 'analyst' | 'manager' | 'auditor';
}

/**
 * Perform login with email & password.
 */
export async function login(
  email: string,
  password: string
): Promise<AuthResponse> {
  const formData = new URLSearchParams();
  formData.append("username", email);
  formData.append("password", password);

  const response = await api.post<AuthResponse>('/login', formData, {
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
  });

  // Store the access_token in localStorage after a successful login
  localStorage.setItem("token", response.data.access_token);

  return response.data;
}

/**
 * Perform registration with email & password.
 */
export async function register(
  email: string,
  password: string,
  full_name: string,
  role: 'analyst' | 'manager' | 'auditor'
): Promise<AuthResponse> {
  const response = await api.post<AuthResponse>('/register', {
    email,
    password,
    full_name,
    role,
  });
  
  // Store the access_token in localStorage after a successful registration
  localStorage.setItem("token", response.data.access_token);
  
  return response.data;
}

/**
 * Retrieve currently authenticated user's profile.
 */
export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: 'analyst' | 'manager' | 'auditor';
  created_at?: string;
}

export async function fetchCurrentUserProfile(): Promise<UserProfile> {
  const response = await api.get('/me'); // Auth bearer
  return response.data;
}

export default api;
