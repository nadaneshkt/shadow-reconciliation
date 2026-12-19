import { createContext } from "react";
import type { UseMutateFunction } from "@tanstack/react-query";
import type { AuthResponse, Credentials, RegisterCredentials, UserProfile } from "../lib/api";

export interface AuthContextType {
  isAuthenticated: boolean;
  user: UserProfile | undefined;
  loading: boolean;
  login: UseMutateFunction<AuthResponse, Error, Credentials>;
  register: UseMutateFunction<AuthResponse, Error, RegisterCredentials>;
  logout: () => void;
  isLoginLoading: boolean;
  isRegisterLoading: boolean;
  loginError: string | null;
  clearLoginError: () => void;
}

export const AuthContext = createContext<AuthContextType | null>(null); 