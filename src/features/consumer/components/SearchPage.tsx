import { useEffect, useRef } from "react";
import { fmt } from "../utils/formatCount";
import { uniquePages } from "../hooks/useVideoInteractions";
import { searchFilters, searchReelPath } from "../utils/searchLocation";
import {
  ArrowRight,
  ArrowUpRight,
  Clapperboard,
  Grid2X2,
  Hash,
  Heart,
  LoaderCircle,
  Music2,
  Search,
  SearchX,
  UserRound,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Avatar from "../../../components/Avatar";
import { API_BASE_URL } from "../../../config/env";
import { useAppSelector } from "../../../reduxHooks";
import {
  searchApi,
  searchCategories,
  type SearchHit,
  type SearchTab,
} from "../services/searchApi";
import CreatorVideoCard from "./CreatorVideoCard";
import styles from "./SearchPage.module.css";

const tabs = ["all", ...searchCategories] as const;
const tabIcons = {
  all: Grid2X2,
  reels: Clapperboard,
  hashtags: Hash,
  users: UserRound,
  sounds: Music2,
};

function searchMediaUrl(value: string | null | undefined) {
  return value?.startsWith("/") && !value.startsWith("//")
    ? API_BASE_URL.replace(/\/$/, "") + value
    : (value ?? undefined);
}

function searchPath(params: Record<string, string>) {
  return "/search?" + new URLSearchParams(params).toString();
}

function ResultList({
  items,
  params,
}: {
  items: SearchHit[];
  params: URLSearchParams;
}) {
  const { t } = useTranslation();
  if (items[0]?.type === "reels") {
    return (
      <div className={styles.videoGrid}>
        {items.map(
          (hit) =>
            hit.type === "reels" && (
              <CreatorVideoCard
                key={hit.id}
                userId={hit.authorId}
                to={searchReelPath(hit.id, params)}
                metadata={
                  <div className={styles.reelDetails}>
                    <Avatar
                      className={styles.reelAvatar}
                      name={hit.authorUsername}
                      src={searchMediaUrl(hit.authorAvatar)}
                    />
                    <span
                      className={styles.reelAuthor}
                      title={"@" + hit.authorUsername}
                    >
                      @{hit.authorUsername}
                    </span>
                    <span
                      className={styles.reelLikes}
                      data-liked={hit.liked}
                      title={t("consumer.myVideos.likes")}
                    >
                      <Heart
                        size={14}
                        fill={hit.liked ? "currentColor" : "none"}
                        aria-hidden
                      />
                      {fmt(hit.likeCount)}
                    </span>
                  </div>
                }
                video={{
                  ...hit,
                  coverUrl: searchMediaUrl(hit.coverUrl),
                }}
              />
            ),
        )}
      </div>
    );
  }
  return (
    <ul className={styles.list}>
      {items.map((hit) => {
        switch (hit.type) {
          case "hashtags":
            return (
              <li key={hit.id}>
                <Link
                  className={styles.result}
                  to={searchPath({ type: "reels", hashtag: hit.name })}
                >
                  <span className={`${styles.icon} ${styles.tagIcon}`}>
                    <Hash size={20} aria-hidden />
                  </span>
                  <span>
                    <strong>#{hit.name}</strong>
                    <small>
                      {t("reelSearch.reelCount", { count: hit.reelCount })}
                    </small>
                  </span>
                  <ArrowUpRight size={16} aria-hidden />
                </Link>
              </li>
            );
          case "users":
            return (
              <li key={hit.id}>
                <Link
                  className={styles.result}
                  to={"/users/" + encodeURIComponent(hit.id)}
                >
                  <Avatar
                    name={hit.nickname || hit.username}
                    src={searchMediaUrl(hit.avatarUrl)}
                    className={styles.icon}
                  />
                  <span>
                    <strong>{hit.nickname || hit.username}</strong>
                    <small>@{hit.username}</small>
                  </span>
                  <ArrowUpRight size={16} aria-hidden />
                </Link>
              </li>
            );
          case "sounds":
            return (
              <li key={hit.id}>
                <Link
                  className={styles.result}
                  to={searchPath({
                    type: "reels",
                    soundId: hit.id,
                    sound: hit.title,
                  })}
                >
                  <span className={`${styles.icon} ${styles.soundIcon}`}>
                    <Music2 size={19} aria-hidden />
                  </span>
                  <span>
                    <strong>{hit.title}</strong>
                    <small>{t("reelSearch.reelsUsingSound")}</small>
                  </span>
                  <ArrowUpRight size={16} aria-hidden />
                </Link>
              </li>
            );
          default:
            return null;
        }
      })}
    </ul>
  );
}

export default function SearchPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const sessionVersion = useAppSelector((state) => state.auth.sessionVersion);
  const filters = searchFilters(params);
  const { q } = filters;
  const type: SearchTab =
    tabs.find((tab) => tab === params.get("type")) ?? "all";
  const hashtag = type === "reels" ? filters.hashtag : undefined;
  const soundId = type === "reels" ? filters.soundId : undefined;
  const filterLabel = hashtag
    ? "#" + hashtag
    : soundId
      ? (params.get("sound") ?? t("reelSearch.sounds"))
      : "";
  const active = Boolean(q.replace(/^[@#]/, "").trim() || hashtag || soundId);
  const overview = searchApi.useSearchOverviewQuery(
    { q, sessionVersion },
    { skip: !active || type !== "all" },
  );
  const results = searchApi.useSearchResultsInfiniteQuery(
    {
      q,
      type: type === "all" ? "reels" : type,
      hashtag,
      soundId,
      sessionVersion,
    },
    { skip: !active || type === "all" },
  );
  const request = type === "all" ? overview : results;
  const groups = overview.currentData?.groups;
  const items = uniquePages(results.currentData);
  const more = useRef<HTMLDivElement>(null);
  const { fetchNextPage, hasNextPage, isFetching, isFetchNextPageError } =
    results;
  useEffect(() => {
    const target = more.current;
    if (
      !target ||
      !hasNextPage ||
      isFetching ||
      isFetchNextPageError ||
      typeof IntersectionObserver === "undefined"
    )
      return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        void fetchNextPage();
      },
      { rootMargin: "0px 0px 280px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [
    fetchNextPage,
    hasNextPage,
    isFetching,
    isFetchNextPageError,
    items.length,
    type,
  ]);
  const hasContent =
    type === "all"
      ? searchCategories.some((tab) => groups?.[tab].data.length)
      : items.length > 0;

  return (
    <div className={`fr-page ${styles.page}`}>
      <header className={styles.finder}>
        <h1>{t("reelSearch.title")}</h1>
        <form
          key={q}
          role="search"
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            const text = String(
              new FormData(event.currentTarget).get("q") ?? "",
            ).trim();
            const target = text.startsWith("#")
              ? "hashtags"
              : text.startsWith("@")
                ? "users"
                : params.has("type")
                  ? type
                  : "reels";
            setParams(text ? { q: text, type: target } : {});
          }}
        >
          <div className={styles.field}>
            <Search size={21} aria-hidden />
            <input
              name="q"
              type="search"
              defaultValue={q}
              maxLength={100}
              aria-label={t("reelSearch.title")}
              placeholder={t("reelSearch.placeholder")}
            />
          </div>
          <button className={styles.submit} type="submit">
            {t("reelSearch.title")}
          </button>
        </form>

        <nav className={styles.tabs} aria-label={t("reelSearch.categories")}>
          {tabs.map((tab) => {
            const Icon = tabIcons[tab];
            return (
              <Link
                key={tab}
                to={
                  tab === type
                    ? { search: params.toString() }
                    : searchPath({ q, type: tab })
                }
                aria-current={type === tab ? "page" : undefined}
              >
                <Icon size={16} aria-hidden />
                {t(`reelSearch.${tab}`)}
              </Link>
            );
          })}
        </nav>
      </header>

      {filterLabel && (
        <div className={styles.filter}>
          <h2>
            {hashtag ? (
              <Hash size={18} aria-hidden />
            ) : (
              <Music2 size={18} aria-hidden />
            )}
            {t("reelSearch.reelsFor", { name: filterLabel })}
          </h2>
          <Link to="/search">{t("reelSearch.clearFilter")}</Link>
        </div>
      )}
      {!active && (
        <p className={styles.status}>
          <span className={styles.statusIcon}>
            <Search size={23} aria-hidden />
          </span>
          {t("reelSearch.prompt")}
        </p>
      )}
      {active && request.isFetching && !hasContent && (
        <p className={styles.status} role="status">
          <LoaderCircle className={styles.spinner} size={22} aria-hidden />
          {t("consumer.common.loading")}
        </p>
      )}
      {active && request.isError && (
        <div className={styles.status} role="alert">
          <p>{t("reelSearch.failed")}</p>
          <button
            type="button"
            onClick={() =>
              type !== "all" && results.isFetchNextPageError
                ? results.fetchNextPage()
                : request.refetch()
            }
          >
            {t("consumer.common.retry")}
          </button>
        </div>
      )}
      {active && request.isSuccess && !request.isFetching && !hasContent && (
        <p className={styles.status}>
          <span className={styles.statusIcon}>
            <SearchX size={23} aria-hidden />
          </span>
          {t("reelSearch.empty")}
        </p>
      )}

      {active && type === "all" && groups && hasContent && (
        <div className={styles.overview}>
          {searchCategories.map((tab) => {
            const group = groups[tab];
            if (!group.data.length) return null;
            const Icon = tabIcons[tab];
            return (
              <section key={tab} className={styles.group} data-category={tab}>
                <header>
                  <h2>
                    <Icon size={19} aria-hidden />
                    {t(`reelSearch.${tab}`)}
                  </h2>
                  {group.hasNext && (
                    <Link to={searchPath({ q, type: tab })}>
                      {t("reelSearch.viewAll")}
                      <ArrowRight size={15} aria-hidden />
                    </Link>
                  )}
                </header>
                <ResultList items={group.data} params={params} />
              </section>
            );
          })}
        </div>
      )}

      {active && type !== "all" && items.length > 0 && (
        <section className={styles.group} aria-label={t(`reelSearch.${type}`)}>
          <ResultList items={items} params={params} />
          {results.hasNextPage && !results.isFetchNextPageError && (
            <div ref={more}>
              <button
                className={styles.more}
                type="button"
                disabled={results.isFetchingNextPage}
                onClick={() => results.fetchNextPage()}
              >
                {t(
                  results.isFetchingNextPage
                    ? "consumer.common.loading"
                    : "consumer.common.loadMore",
                )}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
