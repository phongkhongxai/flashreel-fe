import type { ConsumerVideo } from "../services/consumerRtkApi";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Clapperboard,
  Eye,
  Heart,
  MessageCircle,
  Plus,
} from "lucide-react";
import useMyVideos from "../hooks/useMyVideos";
import MyVideoThumbnail from "./MyVideoThumbnail";
import UploadStatus from "./UploadStatus";
import { statuses } from "../constants/statuses";
import { fmt } from "../utils/formatCount";
import styles from "./VideoStudio.module.css";

const filters = [["ALL", "consumer.myVideos.all"], ...Object.entries(statuses)];

function VideoCard({ video, index, dateFormatter }: { video: ConsumerVideo; index: number; dateFormatter: Intl.DateTimeFormat }) {
  const { t } = useTranslation();
  const path = "/my-videos/" + encodeURIComponent(video.id);
  const date = video.createdAt ? new Date(video.createdAt) : null;
  const counts = [
    [Eye, video.views, "consumer.myVideos.views"],
    [Heart, video.likes, "consumer.myVideos.likes"],
    [MessageCircle, video.commentCount, "consumer.common.comments"],
  ] as const;
  return (
    <article className={styles.videoCard}>
      <MyVideoThumbnail video={video} index={index % 3} />
      <div className={styles.cardBody}>
        <span className={styles.badge} data-status={video.status}>
          {t(statuses[video.status], { defaultValue: video.status })}
        </span>
        <h2>
          <Link to={path}>{video.title}</Link>
        </h2>
        {date && Number.isFinite(date.valueOf()) && (
          <time dateTime={video.createdAt}>{dateFormatter.format(date)}</time>
        )}
        <div className={styles.counts}>
          {counts.map(([Icon, count, label]) => (
            <span
              key={label}
              title={t(label)}
              aria-label={t(label) + " " + fmt(count)}
            >
              <Icon size={15} aria-hidden="true" />
              {fmt(count)}
            </span>
          ))}
        </div>
        {video.status === "REJECTED" && (
          <div className={styles.rejection}>
            {video.reason && <p>{video.reason}</p>}
            <Link to={path + "/resubmit"}>
              {t("consumer.upload.resubmit")}
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}

export default function MyVideos() {
  const { t, i18n } = useTranslation();
  const {
    items,
    filter,
    setFilter,
    page,
    loading,
    loadingMore,
    error,
    retry,
    loadMore,
  } = useMyVideos();
  const visible =
    filter === "ALL" ? items : items.filter((video) => video.status === filter);
  const dateFormatter = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: "medium",
  });

  return (
    <div className={`fr-page ${styles.page}`}>
      <header className={styles.heading}>
        <h1>{t("consumer.common.myVideos")}</h1>
        <Link to="/upload" className={styles.primary}>
          <Plus size={18} aria-hidden="true" />
          {t("consumer.common.upload")}
        </Link>
      </header>
      <UploadStatus inline />
      <div
        className={styles.filters}
        role="group"
        aria-label={t("consumer.myVideos.filterLabel")}
      >
        {filters.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
          >
            {t(label)}
          </button>
        ))}
      </div>
      {loading && (
        <div className={styles.state} role="status">
          {t("consumer.common.loadingVideos")}
        </div>
      )}
      {error && (
        <div className={styles.state} role="alert">
          <p className={styles.error}>{error}</p>
          <button type="button" className={styles.secondary} onClick={retry}>
            {t("consumer.common.retry")}
          </button>
        </div>
      )}
      {visible.length > 0 && (
        <div className={styles.library}>
          {visible.map((video, index) => (
            <VideoCard
              key={video.id}
              video={video}
              index={index}
              dateFormatter={dateFormatter}
            />
          ))}
        </div>
      )}
      {!loading && !error && visible.length === 0 && (
        <div className={styles.state}>
          <span className={styles.symbol}>
            <Clapperboard size={23} />
          </span>
          <p>
            {t(
              filter === "ALL"
                ? "consumer.common.noVideos"
                : "consumer.myVideos.emptyFilter",
            )}
          </p>
          {filter === "ALL" ? (
            <Link className={styles.secondary} to="/upload">
              {t("consumer.myVideos.firstUpload")}
            </Link>
          ) : (
            <button
              className={styles.secondary}
              type="button"
              onClick={() => setFilter("ALL")}
            >
              {t("consumer.myVideos.showAll")}
            </button>
          )}
        </div>
      )}
      {page.hasNext && !error && (
        <button
          type="button"
          className={`${styles.secondary} ${styles.more}`}
          disabled={loadingMore}
          onClick={loadMore}
        >
          {t(
            loadingMore
              ? "consumer.common.loading"
              : "consumer.common.loadMore",
          )}
        </button>
      )}
    </div>
  );
}
