import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { tokenStore } from "./auth/tokenStore";
import {
  login as loginAction,
  loginWithGoogleCode as googleAction,
  logout as logoutAction,
  updateUser as updateUserAction,
} from "./auth/authSlice";

export function useAuth() {
  const dispatch = useDispatch();
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const login = useCallback(
    (username, password) => dispatch(loginAction(username, password)),
    [dispatch],
  );
  const loginWithGoogleCode = useCallback(
    (code, verifier) => dispatch(googleAction(code, verifier)),
    [dispatch],
  );
  const logout = useCallback(() => dispatch(logoutAction()), [dispatch]);
  const updateUser = useCallback(
    (profile) => dispatch(updateUserAction(profile)),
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
