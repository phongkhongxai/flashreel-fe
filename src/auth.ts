import { useCallback } from "react";
import { useAppDispatch, useAppSelector } from "./reduxHooks";
import { tokenStore } from "./auth/tokenStore";
import type { UserResponse } from "./types/api";
import {
  login as loginAction,
  loginWithGoogleCode as googleAction,
  logout as logoutAction,
  updateUser as updateUserAction,
} from "./auth/authSlice";

export function useAuth() {
  const dispatch = useAppDispatch();
  const { user, isAuthenticated } = useAppSelector((state) => state.auth);
  const login = useCallback(
    (username: string, password: string) => dispatch(loginAction(username, password)),
    [dispatch],
  );
  const loginWithGoogleCode = useCallback(
    (code: string, verifier: string) => dispatch(googleAction(code, verifier)),
    [dispatch],
  );
  const logout = useCallback(() => dispatch(logoutAction()), [dispatch]);
  const updateUser = useCallback(
    (profile: UserResponse) => dispatch(updateUserAction(profile)),
    [dispatch],
  );
  return {
    user,
    isAuthenticated,
    token: tokenStore.getToken(),
    login,
    loginWithGoogleCode,
    logout,
    updateUser,
  };
}
