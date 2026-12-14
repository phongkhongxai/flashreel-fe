import type { TFunction } from "i18next";
import type { ReviewVideo } from "../../../utils/reviewVideo";
import { getVideoTitle } from "../../../utils/reviewVideo";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { formatDateTime } from "../../../utils/formatters";
function ReviewVideoInfo({ video, t, rejectionReason }: { video: ReviewVideo; t: TFunction; rejectionReason?: string }) {
  const { i18n } = useTranslation();
  return (
    <section className="card">
      <h2>{t("detail.videoInfo")}</h2>
      <div className="kv">
        <span>{t("detail.title")}</span>
        <strong>{getVideoTitle(video, t)}</strong>
        <span>{t("detail.author")}</span>
        <strong>
          {video.author || t("admin.unknownAuthor")}
          {video.email && " · " + video.email}
        </strong>
        <span>{t("detail.uploadedAt")}</span>
        <strong>
          {formatDateTime(video.uploadedAt, i18n.resolvedLanguage)}
        </strong>
        <span>{t("detail.publicStatus")}</span>
        <strong>
          {video.status === "APPROVED"
            ? t("detail.published")
            : t("admin.notPublic")}
        </strong>
        {rejectionReason && (
          <>
            <span>{t("detail.rejectReason")}</span>
            <strong>{rejectionReason}</strong>
          </>
        )}
      </div>
    </section>
  );
}
ReviewVideoInfo.propTypes = {
  video: PropTypes.object,
  t: PropTypes.func,
  rejectionReason: PropTypes.string,
};
export default ReviewVideoInfo;
