import type { Destination, Entry } from "../services/notificationApi";
import { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, RefreshCw } from "lucide-react";
import { useAppSelector } from "../../../reduxHooks";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Avatar from "../../../components/Avatar";
import { API_BASE_URL } from "../../../config/env";
import { notificationApi } from "../services/notificationApi";
import { uniquePages } from "../hooks/useVideoInteractions";
import { formatLastSeen } from "./chatUpdates";
import "./Notifications.css";

const tabs = [
  "all",
  "comments",
  "likes",
  "messages",
  "followers",
  "mentions",
  "other",
];
const media = (path?: string | null) =>
  path ? API_BASE_URL.replace(/\/$/, "") + path : undefined;
const pathFor = (target: Destination) => {
  const id = encodeURIComponent(target.id);
  if (target.type === "chat") return "/messages/" + id;
  if (target.type === "profile") return "/users/" + id;
  if (target.type === "own-video") return "/my-videos/" + id;
  return (
    "/users/" +
    encodeURIComponent(target.authorId ?? "") +
    "/video/" +
    id +
    (target.commentId
      ? "?comment=" + encodeURIComponent(target.commentId)
      : "?notification=1")
  );
};

export default function Notifications() {
  const { t, i18n } = useTranslation();
  const label = (key: string) => t("notifications." + key);
  const sessionVersion = useAppSelector((state) => state.auth.sessionVersion);
  const [category, setCategory] = useState("all");
  const [message, setMessage] = useState("");
  const [read, mutation] = notificationApi.useReadNotificationMutation();
  const query = notificationApi.useNotificationsInfiniteQuery({
    sessionVersion,
    category,
  });
  const marker = useRef<HTMLDivElement>(null);
  const pull = useRef<number | null>(null);
  const navigate = useNavigate();
  const items = uniquePages(query.currentData);

  useEffect(() => {
    if (
      !marker.current ||
      !query.hasNextPage ||
      query.isFetching ||
      query.isFetchNextPageError
    )
      return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void query.fetchNextPage();
      },
      { rootMargin: "160px" },
    );
    observer.observe(marker.current);
    return () => observer.disconnect();
  }, [
    query.hasNextPage,
    query.isFetching,
    query.isFetchNextPageError,
    query.fetchNextPage,
    category,
  ]);

  async function open(row: Entry) {
    setMessage("");
    try {
      const result = await read({
        id: row.id,
        unread: !row.readAt,
        sessionVersion,
      }).unwrap();
      if (result.destination) navigate(pathFor(result.destination));
      else if (row.kind !== "SYSTEM") setMessage(label("unavailable"));
    } catch {
      setMessage(label("failed"));
    }
  }

  return (
    <section
      className="fr-page fr-notifications"
      onTouchStart={(event) => {
        pull.current = window.scrollY <= 0 ? event.touches[0].clientY : null;
      }}
      onTouchEnd={(event) => {
        if (
          pull.current !== null &&
          event.changedTouches[0].clientY - pull.current > 75
        )
          void query.refetch();
        pull.current = null;
      }}
    >
      <header>
        <h1>{label("title")}</h1>
        <div>
          <button
            type="button"
            className="fr-outline"
            disabled={query.isFetching}
            onClick={() => query.refetch()}
          >
            <RefreshCw size={16} />
            {label("refresh")}
          </button>
          <button
            type="button"
            className="fr-outline"
            disabled={mutation.isLoading}
            onClick={async () => {
              setMessage("");
              try {
                await read({ sessionVersion }).unwrap();
              } catch {
                setMessage(label("failed"));
              }
            }}
          >
            <CheckCheck size={17} />
            {label("readAll")}
          </button>
        </div>
      </header>
      <nav className="fr-filter" aria-label={label("title")}>
        {tabs.map((tab) => (
          <button
            type="button"
            key={tab}
            className={category === tab ? "selected" : ""}
            aria-pressed={category === tab}
            onClick={() => {
              setCategory(tab);
              setMessage("");
            }}
          >
            {label(tab)}
          </button>
        ))}
      </nav>
      {message && <p role="alert">{message}</p>}
      {query.isFetching && !query.currentData && (
        <p role="status">{label("loading")}</p>
      )}
      {query.isError && (
        <p role="alert">
          {label("failed")}{" "}
          <button
            type="button"
            onClick={() =>
              query.isFetchNextPageError
                ? query.fetchNextPage()
                : query.refetch()
            }
          >
            {t("consumer.common.retry")}
          </button>
        </p>
      )}
      {!query.isFetching && !query.isError && !items.length && (
        <div className="fr-notice-empty">
          <Bell />
          {label("empty")}
        </div>
      )}
      <ul>
        {items.map((row) => (
          <li key={row.id}>
            <button
              type="button"
              className="fr-notice-row"
              data-unread={!row.readAt}
              disabled={mutation.isLoading}
              onClick={() => void open(row)}
            >
              <Avatar
                name={row.actor?.nickname || label("other")}
                src={media(row.actor?.avatarUrl)}
              />
              <span>
                <strong>
                  {row.actor?.nickname ||
                    row.actor?.username ||
                    label("system")}
                </strong>{" "}
                {row.content || label(row.kind)}
                {row.unavailable && <small>{label("unavailable")}</small>}
                <small>
                  <time dateTime={row.createdAt}>
                    {formatLastSeen(
                      Date.parse(row.createdAt),
                      Date.now(),
                      i18n.resolvedLanguage,
                      t("chat.justNow"),
                    )}
                  </time>
                  {!row.readAt && (
                    <span className="fr-notice-unread">{label("unread")}</span>
                  )}
                </small>
              </span>
              {row.destination?.thumbnail && (
                <img
                  className="fr-notice-cover"
                  src={media(row.destination.thumbnail)}
                  alt=""
                  loading="lazy"
                />
              )}
            </button>
          </li>
        ))}
      </ul>
      {query.isFetchingNextPage && <p role="status">{label("loading")}</p>}
      <div ref={marker} />
    </section>
  );
}
