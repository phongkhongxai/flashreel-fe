import { ArrowDown, ArrowUp } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAppSelector } from "../../../reduxHooks";
import type { UserResponse } from "../../../types/api";
import { uniquePages } from "../hooks/useVideoInteractions";
import { searchApi } from "../services/searchApi";
import { searchFilters, searchReelPath } from "../utils/searchLocation";
import PublicVideoPlayer from "./PublicVideoPlayer";
import styles from "./SearchReelViewer.module.css";

export default function SearchReelViewer({
  user,
  chatEnabled,
}: {
  user: UserResponse | null;
  chatEnabled: boolean;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const [params] = useSearchParams();
  const sessionVersion = useAppSelector((state) => state.auth.sessionVersion);
  const filters = searchFilters(params);
  const active = Boolean(
    filters.q.replace(/^[@#]/, "").trim() || filters.hashtag || filters.soundId,
  );
  const query = searchApi.useSearchResultsInfiniteQuery(
    { ...filters, type: "reels", sessionVersion },
    { skip: !active },
  );
  const items = uniquePages(query.currentData);
  const index = items.findIndex((item) => item.id === id);
  const nextId = index >= 0 ? items[index + 1]?.id : undefined;
  const previousId = index > 0 ? items[index - 1].id : undefined;
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } =
    query;
  const [waitingFor, setWaitingFor] = useState<string>();
  const frame = useRef<HTMLElement>(null);
  const touchStart = useRef<number | null>(null);
  const wheel = useRef({ at: 0, delta: 0, locked: false });
  const go = useCallback(
    (videoId: string) =>
      navigate(searchReelPath(videoId, params), { replace: true }),
    [navigate, params],
  );

  useEffect(() => {
    frame.current?.scrollIntoView?.({ block: "start" });
  }, []);

  // A shared or refreshed link can point into a page that is not cached yet.
  useEffect(() => {
    if (id && index < 0 && hasNextPage && !isFetching && !isFetchNextPageError)
      void fetchNextPage();
  }, [id, index, hasNextPage, isFetching, isFetchNextPageError, fetchNextPage]);

  useEffect(() => {
    if (!waitingFor) return;
    if (
      waitingFor !== id ||
      isFetchNextPageError ||
      (!hasNextPage && !nextId)
    ) {
      setWaitingFor(undefined);
    } else if (nextId) {
      setWaitingFor(undefined);
      go(nextId);
    }
  }, [waitingFor, id, nextId, hasNextPage, isFetchNextPageError, go]);

  const move = useCallback(
    (direction: 1 | -1) => {
      const target = direction < 0 ? previousId : nextId;
      if (target) {
        setWaitingFor(undefined);
        go(target);
      } else if (
        direction > 0 &&
        index >= 0 &&
        id &&
        hasNextPage &&
        !isFetchNextPageError
      ) {
        setWaitingFor(id);
        if (!isFetching) void fetchNextPage();
      }
    },
    [
      previousId,
      nextId,
      index,
      id,
      hasNextPage,
      isFetching,
      isFetchNextPageError,
      go,
      fetchNextPage,
    ],
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        (event.target instanceof Element &&
          event.target.closest(
            ".fr-comments, input, textarea, select, [contenteditable]",
          ))
      )
        return;
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      move(event.key === "ArrowDown" ? 1 : -1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move]);

  const backTo = "/search" + (params.size ? "?" + params.toString() : "");
  const canMoveNext = Boolean(nextId || (index >= 0 && hasNextPage));
  return (
    <section
      ref={frame}
      className={styles.viewer}
      onWheel={(event) => {
        if (
          Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
          (event.target instanceof Element &&
            event.target.closest(".fr-comments"))
        )
          return;
        const now = performance.now();
        if (now - wheel.current.at > 200)
          wheel.current = { at: now, delta: 0, locked: false };
        wheel.current.at = now;
        wheel.current.delta +=
          event.deltaMode === 0 ? event.deltaY : event.deltaY * 30;
        if (!wheel.current.locked && Math.abs(wheel.current.delta) >= 40) {
          wheel.current.locked = true;
          move(wheel.current.delta > 0 ? 1 : -1);
        }
      }}
      onTouchStart={(event) => {
        touchStart.current =
          event.touches.length === 1 &&
          event.target instanceof Element &&
          event.target.closest("video, [data-reel-tap-surface]")
            ? event.touches[0].clientY
            : null;
      }}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        touchStart.current = null;
        if (start === null || !event.changedTouches.length) return;
        const delta = start - event.changedTouches[0].clientY;
        if (Math.abs(delta) >= 55) move(delta > 0 ? 1 : -1);
      }}
      onTouchCancel={() => {
        touchStart.current = null;
      }}
    >
      <PublicVideoPlayer
        user={user}
        chatEnabled={chatEnabled}
        backTo={backTo}
        keepCommentsOpen
      />
      {active && (
        <div className={styles.controls}>
          <button
            type="button"
            aria-label={t("consumer.video.previous")}
            disabled={!previousId}
            onClick={() => move(-1)}
          >
            <ArrowUp size={21} aria-hidden />
          </button>
          <button
            type="button"
            aria-label={t("consumer.video.next")}
            disabled={!canMoveNext || isFetchNextPageError}
            onClick={() => move(1)}
          >
            <ArrowDown size={21} aria-hidden />
          </button>
          {(waitingFor === id || (index < 0 && isFetching)) && (
            <p role="status">{t("consumer.common.loading")}</p>
          )}
          {query.isError && (
            <div role="alert" className={styles.error}>
              <span>{t("reelSearch.failed")}</span>
              <button
                type="button"
                onClick={() =>
                  isFetchNextPageError ? fetchNextPage() : query.refetch()
                }
              >
                {t("consumer.common.retry")}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
