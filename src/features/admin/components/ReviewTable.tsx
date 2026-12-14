import type { i18n as I18n, TFunction } from "i18next";
import type { ReviewMode, ReviewVideo } from "../../../utils/reviewVideo";
import type { VideoStatus } from "../../../types/api";
import type useAdminDashboard from "../hooks/useAdminDashboard";

export type ReviewTableProps = {
  error: string;
  isLoading: boolean;
  videos: ReviewVideo[];
  onOpen: (id: string, mode: ReviewMode) => void;
  t: TFunction;
  i18n: I18n;
  status: VideoStatus;
  pageInfo: ReturnType<typeof useAdminDashboard>["pageInfo"];
  onRetry: () => void;
};
import { formatDateTime, formatNumber } from "../../../utils/formatters";
import { getVideoTitle } from "../../../utils/reviewVideo";
import StatusBadge from "../../../components/StatusBadge";
import Thumbnail from "../../../components/Thumbnail";
import PropTypes from "prop-types";
import { useMemo } from "react";
import Avatar from "../../../components/Avatar";
import { adminGetVideos } from "../../../services/adminVideoApi";
import { statusToApi } from "../../../constants/reviewConfig";
function ReviewTable({
  error,
  isLoading,
  videos,
  onOpen,
  t,
  i18n,
  status,
  pageInfo,
  onRetry,
}: ReviewTableProps) {
  const refreshAvatar = useMemo(() => {
    let pending: ReturnType<typeof adminGetVideos> | null = null;
    return async (videoId: string) => {
      if (!pending) {
        pending = adminGetVideos({
          status: statusToApi[status],
          page: pageInfo.page,
          size: pageInfo.size,
        }).finally(() => {
          pending = null;
        });
      }
      const page = await pending;
      return page.content?.find((item) => item.id === videoId)?.authorAvatar;
    };
  }, [status, pageInfo.page, pageInfo.size]);
  return (
    <div className="tableWrap">
      {error && (
        <div className="formError tableError" role="alert">
          <span>{error}</span>
          <button className="btn" type="button" onClick={onRetry}>
            {t("admin.retry")}
          </button>
        </div>
      )}
      {!error && (
        <table
          className="admin-review-table"
          role="table"
          aria-label={t("table.reviewList")}
        >
          <thead>
            <tr>
              <th>{t("table.video")}</th>
              <th>{t("table.author")}</th>
              <th>{t("table.uploadedAt")}</th>
              <th>{t("table.status")}</th>
              <th>{t("table.metrics")}</th>
              <th>{t("table.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={6} className="empty">
                  {t("table.loading")}
                </td>
              </tr>
            )}
            {!isLoading &&
              videos.map((videoItem) => (
                <tr key={videoItem.id}>
                  <td className="admin-video-cell">
                    <div className="videoCell">
                      <Thumbnail
                        palette={videoItem.palette}
                        coverUrl={videoItem.coverUrl}
                      />
                      <div>
                        <strong>{getVideoTitle(videoItem, t)}</strong>
                      </div>
                    </div>
                  </td>
                  <td data-label={t("table.author")}>
                    <div className="user">
                      <Avatar
                        className="avatar"
                        name={videoItem.author}
                        src={videoItem.authorAvatar}
                        onRefresh={() => refreshAvatar(videoItem.id)}
                      />

                      <div>
                        {videoItem.author || t("admin.unknownAuthor")}
                        <br />
                        <small>{videoItem.email}</small>
                      </div>
                    </div>
                  </td>
                  <td data-label={t("table.uploadedAt")}>
                    {formatDateTime(
                      videoItem.uploadedAt,
                      i18n.resolvedLanguage,
                    )}
                  </td>
                  <td data-label={t("table.status")}>
                    <StatusBadge status={videoItem.status} />
                  </td>
                  <td data-label={t("table.metrics")}>
                    {t("table.views")}{" "}
                    {formatNumber(videoItem.views, i18n.language)} ·{" "}
                    {t("table.likes")}{" "}
                    {formatNumber(videoItem.likes, i18n.language)} ·{" "}
                    {t("table.comments")}{" "}
                    {formatNumber(videoItem.comments ?? 0, i18n.language)}
                  </td>
                  <td className="admin-row-actions">
                    <button
                      className={
                        videoItem.status === "REVIEWING" ||
                        videoItem.status === "UNDER_REVIEW"
                          ? "btn primary"
                          : "btn"
                      }
                      disabled={isLoading}
                      onClick={() => onOpen(videoItem.id, "review")}
                    >
                      {videoItem.status === "REVIEWING" ||
                      videoItem.status === "UNDER_REVIEW"
                        ? t("button.review")
                        : t("button.view")}
                    </button>
                    <button
                      className="btn"
                      disabled={isLoading}
                      onClick={() => onOpen(videoItem.id, "preview")}
                    >
                      {t("button.preview")}
                    </button>
                  </td>
                </tr>
              ))}
            {!isLoading && videos.length === 0 && (
              <tr>
                <td colSpan={6} className="empty">
                  {t("table.empty")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </div>
  );
}
ReviewTable.propTypes = {
  error: PropTypes.string,
  isLoading: PropTypes.bool,
  videos: PropTypes.array,
  onOpen: PropTypes.func,
  t: PropTypes.func,
  i18n: PropTypes.object,
  onRetry: PropTypes.func,
  status: PropTypes.string,
  pageInfo: PropTypes.shape({ page: PropTypes.number, size: PropTypes.number })
    .isRequired,
};
export default ReviewTable;
