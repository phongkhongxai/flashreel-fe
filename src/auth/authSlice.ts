import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { AUTH_USER_KEY, tokenStore } from "./tokenStore";
import type { UserResponse, AuthenticationResponse } from "../types/api";
import {
  adminLogin as adminLoginRequest,
  authenticateOutbound,
  login as loginRequest,
  logout as logoutRequest,
} from "../services/authApi";
import { getMyInfo } from "../services/userApi";
import { removeChatNotifications } from "../features/consumer/components/chatPush";

export type AuthState = {
  user: UserResponse | null;
  isAuthenticated: boolean;
  sessionVersion: number;
};
export function readSession(): AuthState {
  let user: UserResponse | null = null;
  try {
    user = JSON.parse(localStorage.getItem(AUTH_USER_KEY) || "null");
  } catch {
    /* invalid saved profile */
  }
  return {
    user,
    isAuthenticated: Boolean(tokenStore.getToken()),
    sessionVersion: tokenStore.getGeneration(),
  };
}
const authSlice = createSlice({
  name: "auth",
  initialState: {
    user: null,
    isAuthenticated: false,
    sessionVersion: 0,
  } as AuthState,
  reducers: {
    sessionChanged: (_state, action: PayloadAction<AuthState>) =>
      action.payload,
    userChanged: (state, action: PayloadAction<UserResponse | null>) => {
      state.user = action.payload;
    },
  },
});
export const { sessionChanged, userChanged } = authSlice.actions;
export default authSlice.reducer;

async function persist(
  pair: AuthenticationResponse,
  expectedGeneration: number,
  dispatch: any,
) {
  if (tokenStore.getGeneration() !== expectedGeneration)
    throw Error("Session changed");
  if (!pair.accessToken || !pair.refreshToken)
    throw Error("Authentication response did not include both tokens");
  localStorage.removeItem(AUTH_USER_KEY);
  dispatch(userChanged(null));
  tokenStore.setTokens(pair.accessToken, pair.refreshToken);
  const generation = tokenStore.getGeneration();
  try {
    const profile = await getMyInfo();
    if (generation !== tokenStore.getGeneration())
      throw Error("Session changed");
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(profile));
    dispatch(userChanged(profile));
    return profile;
  } catch (error) {
    if (generation === tokenStore.getGeneration()) tokenStore.clear();
    throw error;
  }
}
export const login =
  (username: string, password: string) => async (dispatch: any) => {
    const generation = tokenStore.getGeneration();
    return persist(
      await loginRequest(username, password),
      generation,
      dispatch,
    );
  };
export const loginAsAdmin =
  (username: string, password: string) => async (dispatch: any) => {
    const generation = tokenStore.getGeneration();
    return persist(
      await adminLoginRequest(username, password),
      generation,
      dispatch,
    );
  };
export const loginWithGoogleCode =
  (code: string, verifier: string) => async (dispatch: any) => {
    const generation = tokenStore.getGeneration();
    return persist(
      await authenticateOutbound(code, verifier),
      generation,
      dispatch,
    );
  };
export const logout = () => async () => {
  const userId = readSession().user?.id;
  const generation = tokenStore.getGeneration();
  await removeChatNotifications(userId).catch(() => {});
  if (generation !== tokenStore.getGeneration()) return;
  const accessToken = tokenStore.getToken(),
    refreshToken = tokenStore.getRefreshToken();
  tokenStore.clear();
  if (!accessToken && !refreshToken) return;
  try {
    await logoutRequest(accessToken || undefined, refreshToken || undefined);
  } catch (error) {
    if (refreshToken && (error as { status?: number }).status === 401 && accessToken)
      await logoutRequest(undefined, refreshToken);
    else throw error;
  }
};
export const updateUser = (profile: UserResponse) => (dispatch: any) => {
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(profile));
  dispatch(userChanged(profile));
};
