import { useEffect, useRef, useState } from "react";
import { useAppSelector } from "../../../reduxHooks";
import { usePlaybackQuery } from "../services/consumerRtkApi";

export default function usePlaybackSource(id?: string) {
  const sessionVersion = useAppSelector((state) => state.auth.sessionVersion);
  const query = usePlaybackQuery(
    { id: id ?? "", sessionVersion },
    { skip: !id, refetchOnMountOrArgChange: true },
  );
  const [source, setSource] = useState<{ key: string; videoUrl: string; coverUrl?: string } | null>(null);
  const [mediaError, setMediaError] = useState(false);
  const attempted = useRef(false);
  const resumeAt = useRef(0);
  const key = `${sessionVersion}:${id}`;
  const current = query.currentData;
  useEffect(() => {
    attempted.current = false;
    resumeAt.current = 0;
    setMediaError(false);
    setSource(null);
    if (!id) return;
    let active = true;
    query
      .refetch()
      .unwrap()
      .then((fresh) => {
        if (active)
          setSource({
            key,
            videoUrl: fresh.videoUrl,
            coverUrl: fresh.coverUrl,
          });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [key]);
  const media = source?.key === key ? source : null;
  async function onMediaError(event: React.SyntheticEvent<HTMLVideoElement>) {
    if (attempted.current) {
      setMediaError(true);
      return;
    }
    attempted.current = true;
    resumeAt.current = event?.currentTarget?.currentTime || 0;
    try {
      const fresh = await query.refetch().unwrap();
      if (!fresh.videoUrl) throw Error("No playback URL");
      setSource({ key, videoUrl: fresh.videoUrl, coverUrl: fresh.coverUrl });
    } catch {
      setMediaError(true);
    }
  }
  function onLoadedMetadata(event: React.SyntheticEvent<HTMLVideoElement>) {
    if (resumeAt.current) {
      event.currentTarget.currentTime = resumeAt.current;
      resumeAt.current = 0;
    }
  }
  async function retry() {
    attempted.current = false;
    setMediaError(false);
    try {
      const fresh = await query.refetch().unwrap();
      setSource({ key, videoUrl: fresh.videoUrl, coverUrl: fresh.coverUrl });
    } catch {
      /* query exposes the error */
    }
  }
  const pending = Boolean(id && !media && (!query.isError || query.isFetching));
  return {
    ...query,
    playback: current,
    media,
    mediaError,
    pending,
    onMediaError,
    onLoadedMetadata,
    retry,
  };
}
