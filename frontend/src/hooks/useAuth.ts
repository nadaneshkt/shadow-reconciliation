import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { login, register, fetchCurrentUserProfile } from "../lib/api";
import type { AuthResponse, Credentials, RegisterCredentials, UserProfile } from "../lib/api";
import { useState } from "react";

export function useAuth() {
  const queryClient = useQueryClient();
  const [loginError, setLoginError] = useState<string | null>(null);
  
  // Check for a token first
  const token = localStorage.getItem("token");

  // Query for the current user's profile
  const {
    data: user,
    isLoading,
  } = useQuery<UserProfile>({
    queryKey: ['currentUserProfile'],
    queryFn: fetchCurrentUserProfile,
    enabled: !!token // only fetch if we have a token
  });

  // Mutation for logging in
  const loginMutation = useMutation<AuthResponse, Error, Credentials>({
    mutationFn: (credentials) => login(credentials.email, credentials.password),
    onMutate() {
      // Submitting again clears the previous error until this attempt settles.
      setLoginError(null);
    },
    onSuccess(data) {
      localStorage.setItem("token", data.access_token);
      setLoginError(null);
      queryClient.invalidateQueries({ queryKey: ['currentUserProfile'] });
    },
    onError(error) {
      localStorage.removeItem("token");
      setLoginError("Invalid email or password");
      queryClient.removeQueries({ queryKey: ['currentUserProfile'] });
      console.error(error);
    },
  });

  // Mutation for registering
  const registerMutation = useMutation<AuthResponse, Error, RegisterCredentials>({
    mutationFn: (credentials) => register(credentials.email, credentials.password, credentials.full_name, credentials.role),
    onSuccess(data) {
      localStorage.setItem("token", data.access_token);
      // After registering, invalidate and refetch the profile
      queryClient.invalidateQueries({ queryKey: ['currentUserProfile'] });
    },
    onError(error) {
      console.error(error);
    },
  });

  // Perform a logout
  function logout() {
    localStorage.removeItem("token");
    // Clear the user profile from cache
    queryClient.removeQueries({ queryKey: ['currentUserProfile'] });
  }

  function clearLoginError() {
    setLoginError(null);
  }

  return {
    isAuthenticated: !!token,
    user,
    // Only block on the initial profile load; background refetches keep the
    // user authenticated as long as the token is still present.
    loading: !!token && isLoading,
    login: loginMutation.mutateAsync,
    register: registerMutation.mutate,
    logout,
    isLoginLoading: loginMutation.isPending,
    isRegisterLoading: registerMutation.isPending,
    loginError,
    clearLoginError,
  };
}

