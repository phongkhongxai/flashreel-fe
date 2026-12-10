import { useTranslation } from "react-i18next";
import useUpload from "../hooks/useUpload.js";
import { Link } from "react-router-dom";
import { UploadCloud } from "lucide-react";
import { ArrowLeft } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { submitConsumerUpload } from "../services/uploadSlice";
import PropTypes from "prop-types";
function Upload({ resubmit }) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const sessionVersion = useSelector((state) => state.auth.sessionVersion);
  const isSubmitting = useSelector(
    (state) => state.consumerUpload.status === "uploading",
  );
  const { nav, id, title, setTitle, file, url, error, setError, pick } =
    useUpload({
      resubmit,
    });
  return (
    <div className="fr-page fr-form-page">
      <Link className="fr-back" to={resubmit ? "/my-videos" : "/"}>
        <ArrowLeft size={16} />
        {t("consumer.common.back")}
      </Link>
      <span className="fr-eyebrow">{t("consumer.upload.eyebrow")}</span>
      <h1>
        {resubmit ? t("consumer.upload.resubmit") : t("consumer.upload.title")}
      </h1>
      <p>{t("consumer.upload.description")}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!resubmit && !file) {
            setError(t("consumer.upload.required"));
            return;
          }
          if (error || isSubmitting || !title.trim() || (resubmit && !id))
            return;
          dispatch(
            submitConsumerUpload({
              title: title.trim(),
              file: file || undefined,
              videoId: resubmit ? id : undefined,
              sessionVersion,
            }),
          );
          nav("/my-videos");
        }}
      >
        <label
          className="fr-upload-zone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            pick(e.dataTransfer.files[0]);
          }}
        >
          {url ? (
            <video
              src={url}
              controls
              onLoadedMetadata={(e) => {
                let d = e.currentTarget.duration;
                if (d < 5 || d > 180) setError(t("consumer.upload.duration"));
              }}
              onError={() => setError(t("consumer.upload.unreadable"))}
            />
          ) : (
            <>
              <span>
                <UploadCloud size={28} />
              </span>
              <b>{t("consumer.upload.choose")}</b>
              <small>{t("consumer.upload.drop")}</small>
              <em>{t("consumer.upload.formats")}</em>
            </>
          )}
          <input
            type="file"
            accept="video/mp4,video/quicktime,.mov"
            onChange={(e) => pick(e.target.files[0])}
          />
        </label>
        {file && <p>{file.name}</p>}
        <label>
          {t("consumer.upload.videoTitle")}
          <small>{title.length}/60</small>
          <input
            required
            maxLength={60}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("consumer.upload.placeholder")}
          />
        </label>
        <div className="fr-note">{t("consumer.upload.reviewNote")}</div>
        {error && <p className="fr-error">{error}</p>}
        <button
          className="fr-primary"
          disabled={isSubmitting || !!error || !title.trim()}
        >
          {isSubmitting
            ? t("consumer.upload.submitting")
            : resubmit
              ? t("consumer.upload.resubmitReview")
              : t("consumer.upload.submitReview")}{" "}
          <span>→</span>
        </button>
      </form>
    </div>
  );
}
Upload.propTypes = {
  resubmit: PropTypes.bool,
};
export default Upload;
