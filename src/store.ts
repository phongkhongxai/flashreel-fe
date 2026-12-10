import { configureStore } from "@reduxjs/toolkit";
import authReducer, { readSession, sessionChanged } from "./auth/authSlice";
import { AUTH_SESSION_CHANGED_EVENT } from "./auth/tokenStore";
import { consumerRtkApi } from "./features/consumer/services/consumerRtkApi";
import uploadReducer from "./features/consumer/services/uploadSlice";

export function createAppStore() {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      consumerUpload: uploadReducer,
      [consumerRtkApi.reducerPath]: consumerRtkApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(consumerRtkApi.middleware),
    preloadedState: { auth: readSession() },
  });
  const sync = () => {
    const next = readSession();
    const changed =
      next.sessionVersion !== store.getState().auth.sessionVersion;
    store.dispatch(sessionChanged(next));
    if (changed) store.dispatch(consumerRtkApi.util.resetApiState());
  };
  window.addEventListener(AUTH_SESSION_CHANGED_EVENT, sync);
  return Object.assign(store, {
    dispose: () => window.removeEventListener(AUTH_SESSION_CHANGED_EVENT, sync),
  });
}
export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
