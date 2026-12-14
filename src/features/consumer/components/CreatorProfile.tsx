import type { UserResponse } from "../../../types/api";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Grid2X2, UserRoundPlus, Check } from "lucide-react";
import PropTypes from "prop-types";
import Avatar from "../../../components/Avatar";
import useMediaRefresh from "../hooks/useMediaRefresh";
import CreatorVideoCard from "./CreatorVideoCard";
import useCreatorProfile from "../hooks/useCreatorProfile";
import { fmt } from "../utils/formatCount";
import styles from "./CreatorProfile.module.css";
export default function CreatorProfile({ user, chatEnabled }: { user: UserResponse | null; chatEnabled: boolean }) {
  const { t } = useTranslation();
  const refreshMedia = useMediaRefresh();
  const { userId } = useParams();
  const {
    profile,
    items,
    page,
    loading,
    videosLoading,
    loadingMore,
    error,
    videoError,
    following,
    followingBusy,
    followError,
    loadMore,
    toggleFollow,
    retry,
  } = useCreatorProfile(userId, user?.id);
  return (
    <div className={styles.page}>
      <Link className={styles.back} to="/">
        <ArrowLeft size={17} />
        {t("consumer.creator.back")}
      </Link>
      {loading && <p role="status">{t("consumer.creator.loading")}</p>}
      {error && (
        <div role="alert">
          <p>{error}</p>
          <button className={styles.secondary} onClick={retry}>
            {t("consumer.common.retry")}
          </button>
        </div>
      )}
      {profile && (
        <>
          <header className={styles.header}>
            <Avatar
              key={profile.id}
              className={styles.avatar}
              name={profile.nickname || profile.displayName || profile.username}
              src={profile.avatarUrl}
              onRefresh={() =>
                refreshMedia("profile", profile.id)
              }
            />
            <div className={styles.identity}>
              <p className={styles.handle}>@{profile.username}</p>
              <h1>
                {profile.nickname || profile.displayName || profile.username}
              </h1>
              <div className={styles.stats}>
                <div>
                  <strong>{fmt(profile.followingCount || 0)}</strong>
                  <span>{t("consumer.common.following")}</span>
                </div>
                <div>
                  <strong>{fmt(profile.followerCount || 0)}</strong>
                  <span>{t("consumer.common.followers")}</span>
                </div>
                <div>
                  <strong>{fmt(profile.videoCount || 0)}</strong>
                  <span>{t("consumer.common.videos")}</span>
                </div>
              </div>
              <p className={styles.bio}>
                {profile.bio || t("consumer.creator.bio")}
              </p>
              <div className={styles.actions}>
                {chatEnabled && user?.id !== userId && (
                  <Link className={styles.secondary} to={"/messages?peer=" + encodeURIComponent(userId ?? "")}>
                    {t("chat.message")}
                  </Link>
                )}
                {user?.id === userId ? (
                  <Link className={styles.secondary} to="/profile">
                    {t("consumer.common.editProfile")}
                  </Link>
                ) : (
                  <button
                    className={following ? styles.secondary : styles.follow}
                    disabled={following === null || followingBusy}
                    onClick={toggleFollow}
                  >
                    {following ? (
                      <>
                        <Check size={17} />
                        {t("consumer.common.following")}
                      </>
                    ) : (
                      <>
                        <UserRoundPlus size={17} />
                        {t("consumer.common.follow")}
                      </>
                    )}
                  </button>
                )}
              </div>
              {followError && (
                <p className={styles.error} role="alert">
                  {followError}{" "}
                  <button onClick={retry}>{t("consumer.common.retry")}</button>
                </p>
              )}
            </div>
          </header>
          <section className={styles.videos}>
            <div className={styles.tabs}>
              <span>
                <Grid2X2 size={17} />
                {t("consumer.common.videos")}
              </span>
            </div>
            {videoError && (
              <p className={styles.error} role="alert">
                {videoError}{" "}
                <button onClick={page.nextCursor ? loadMore : retry}>
                  {t("consumer.common.retry")}
                </button>
              </p>
            )}
            {videosLoading && (
              <p className={styles.empty} role="status">
                {t("consumer.common.loadingVideos")}
              </p>
            )}
            {!videosLoading && !videoError && items.length === 0 && (
              <p className={styles.empty}>{t("consumer.creator.noVideos")}</p>
            )}
            <div className={styles.grid}>
              {items.map((v) => (
                <CreatorVideoCard key={v.id} video={v} userId={userId ?? ""} />
              ))}
            </div>
            {page.hasNext && (
              <button
                className={styles.loadMore}
                disabled={loadingMore}
                onClick={loadMore}
              >
                {loadingMore
                  ? t("consumer.common.loading")
                  : t("consumer.common.loadMore")}
              </button>
            )}
          </section>
        </>
      )}
    </div>
  );
}
CreatorProfile.propTypes = { user: PropTypes.object };
