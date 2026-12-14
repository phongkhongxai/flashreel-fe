import { CheckCircle2, CircleAlert, UploadCloud, X } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../../../reduxHooks";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { dismissUpload } from "../services/uploadSlice";

export default function UploadStatus({ inline = false }) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { title, videoId, status, error } = useAppSelector(
    (state) => state.consumerUpload,
  );
  if (status === "idle") return null;

  const uploading = status === "uploading";
  const failed = status === "failed";
  const statusKey = uploading
    ? "consumer.upload.background"
    : failed
      ? "consumer.upload.failed"
      : "consumer.upload.complete";
  const Icon = uploading ? UploadCloud : failed ? CircleAlert : CheckCircle2;
  const retryPath = videoId
    ? "/my-videos/" + encodeURIComponent(videoId) + "/resubmit"
    : "/upload";
  return (
    <aside
      className="fr-upload-status"
      data-state={status}
      data-inline={inline || undefined}
      aria-label={t("consumer.upload.taskLabel")}
    >
      <Icon size={20} aria-hidden="true" />
      <div role={failed ? "alert" : "status"}>
        <strong>{t(statusKey)}</strong>
        <span title={title}>{title}</span>
        {failed && error && <small>{error}</small>}
        {!uploading && (failed || !inline) && (
          <Link
            to={failed ? retryPath : "/my-videos"}
            onClick={() => dispatch(dismissUpload())}
          >
            {t(failed ? "consumer.common.upload" : "consumer.common.myVideos")}
          </Link>
        )}
      </div>
      {!uploading && (
        <button
          type="button"
          aria-label={t("consumer.upload.dismiss")}
          onClick={() => dispatch(dismissUpload())}
        >
          <X size={17} />
        </button>
      )}
    </aside>
  );
}
