import type { LibrarySound } from "./soundApi";
import { useCallback, useEffect, useRef, useState } from "react";
import { loadSoundPreview, loadSounds } from "./soundApi";

export function useSoundLibrary(admin: boolean, query: string) {
  const [rows, setRows] = useState<LibrarySound[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const generation = useRef(0);
  const load = useCallback(
    async (after?: string | null) => {
      const version = ++generation.current;
      setLoading(true);
      setFailed(false);
      if (!after) {
        setRows([]);
        setCursor(null);
      }
      try {
        const page = await loadSounds(admin, query, after ?? undefined);
        if (version !== generation.current) return;
        setRows((previous) =>
          after ? [...previous, ...page.data] : page.data,
        );
        setCursor(page.nextCursor);
      } catch {
        if (version === generation.current) setFailed(true);
      } finally {
        if (version === generation.current) setLoading(false);
      }
    },
    [admin, query],
  );
  useEffect(() => {
    const timer = setTimeout(() => void load(), 250);
    return () => {
      clearTimeout(timer);
      generation.current++;
    };
  }, [load]);
  return { rows, cursor, loading, failed, load, setRows };
}

export function useSoundPreview(id?: string, admin = false) {
  const [preview, setPreview] = useState<{ id: string; retry: number; url?: string; failed?: boolean } | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!id) return;
    let active = true;
    let url: string | undefined;
    loadSoundPreview(id, admin)
      .then((blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setPreview({ id, retry, url });
      })
      .catch(() => {
        if (active) setPreview({ id, retry, failed: true });
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, admin, retry]);
  const current =
    preview?.id === id && preview?.retry === retry ? preview : null;
  return {
    ...current,
    loading: Boolean(id && !current),
    retry: () => setRetry((n) => n + 1),
  };
}
