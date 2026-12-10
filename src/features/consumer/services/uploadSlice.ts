import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { AuthState } from "../../../auth/authSlice";
import { sessionChanged } from "../../../auth/authSlice";
import { tokenStore } from "../../../auth/tokenStore";
import { publishVideo, resubmitVideo } from "../../../services/videoApi";
import { consumerRtkApi } from "./consumerRtkApi";
import type { VideoSoundMix } from "../../../types/api";

type UploadInput =
  | { title: string; file: Blob; videoId?: undefined }
  | { title: string; file?: Blob; videoId: string };

type UploadState = {
  status: "idle" | "uploading" | "succeeded" | "failed";
  requestId: string | null;
  sessionVersion: number | null;
  title: string;
  videoId: string | null;
  error: string | null;
};

const initialState: UploadState = {
  status: "idle",
  requestId: null,
  sessionVersion: null,
  title: "",
  videoId: null,
  error: null,
};

export const submitConsumerUpload = createAsyncThunk<
  void,
  UploadInput & { sessionVersion: number; soundMix?: VideoSoundMix },
  { state: { auth: AuthState; consumerUpload: UploadState } }
>(
  "consumerUpload/submit",
  async (input, { dispatch, getState }) => {
    const userId = getState().auth.user?.id;
    if (input.videoId !== undefined) {
      await resubmitVideo(input.videoId, {
        title: input.title,
        videoFile: input.file,
        soundMix: input.soundMix,
      });
    } else {
      await publishVideo({
        title: input.title,
        videoFile: input.file,
        soundMix: input.soundMix,
      });
    }

    if (tokenStore.getGeneration() !== input.sessionVersion) return;
    dispatch(
      consumerRtkApi.util.invalidateTags([
        { type: "MyVideos", id: "LIST" },
        { type: "Profile", id: "ME" },
        ...(userId
          ? [
              { type: "Profile" as const, id: userId },
              { type: "UserVideos" as const, id: userId },
            ]
          : []),
        ...(input.videoId
          ? [{ type: "Video" as const, id: input.videoId }]
          : []),
      ]),
    );
  },
  {
    condition: (input, { getState }) =>
      getState().auth.isAuthenticated &&
      getState().auth.sessionVersion === input.sessionVersion &&
      getState().consumerUpload.status !== "uploading",
  },
);

const uploadSlice = createSlice({
  name: "consumerUpload",
  initialState,
  reducers: {
    dismissUpload(state) {
      if (state.status !== "uploading") return initialState;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(sessionChanged, (state, action) => {
        if (
          !action.payload.isAuthenticated ||
          state.sessionVersion !== action.payload.sessionVersion
        )
          return initialState;
      })
      .addCase(submitConsumerUpload.pending, (_, { meta }) => ({
        ...initialState,
        status: "uploading",
        requestId: meta.requestId,
        sessionVersion: meta.arg.sessionVersion,
        title: meta.arg.title,
        videoId: meta.arg.videoId ?? null,
      }))
      .addCase(submitConsumerUpload.fulfilled, (state, { meta }) => {
        if (state.requestId === meta.requestId) state.status = "succeeded";
      })
      .addCase(submitConsumerUpload.rejected, (state, { meta, error }) => {
        if (state.requestId !== meta.requestId) return;
        state.status = "failed";
        state.error = error.message ?? null;
      });
  },
});

export const { dismissUpload } = uploadSlice.actions;
export default uploadSlice.reducer;
