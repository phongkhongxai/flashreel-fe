import type { ReviewVideo } from "../../../utils/reviewVideo";
import type { RejectReasonType } from "../../../types/api";

type ReviewDetailProps = {
  video: ReviewVideo;
  selectedReason: RejectReasonType;
  onReason: (value: RejectReasonType) => void;
  customReason: string;
  onCustomReason: (value: string) => void;
  onBack: () => void;
  onApprove: () => Promise<void>;
  onReject: () => Promise<void>;
  onTakeDown: () => Promise<void>;
  canShowActions: boolean;
};
import ReviewReasonForm from "./ReviewReasonForm";
import ReviewVideoInfo from "./ReviewVideoInfo";
import useReviewDetail from "../hooks/useReviewDetail";
import { Check } from "lucide-react";
import { ChevronLeft } from "lucide-react";
import { Play } from "lucide-react";
import { Trash2 } from "lucide-react";
import { X } from "lucide-react";
import { getVideoTitle } from "../../../utils/reviewVideo";
import StatusBadge from "../../../components/StatusBadge";
import PropTypes from "prop-types";
function ReviewDetail({
  video,
  selectedReason,
  onReason,
  customReason,
  onCustomReason,
  onBack,
  onApprove,
  onReject,
  onTakeDown,
  canShowActions,
}: ReviewDetailProps) {
  const {
    t,
    actionError,
    submittingAction,
    isSubmitting,
    rejectionReason,
    showReviewActions,
    showTakeDownAction,
    runAction,
  } = useReviewDetail(video, canShowActions);
  return (
    <section>
      <header className="detailTop">
        <button className="back" disabled={isSubmitting} onClick={onBack}>
          <ChevronLeft size={18} /> {t("button.backToList")}
        </button>
        <StatusBadge status={video.status} />
      </header>
      <div className="layout">
        <div className="admin-preview-panel">
          <div className={`preview ${video.palette}`}>
            {video.videoPreviewUrl ? (
              <video
                className="previewVideo"
                controls
                muted
                playsInline
                poster={video.coverUrl || undefined}
                preload="metadata"
                src={video.videoPreviewUrl}
              />
            ) : (
              <div className="admin-preview-empty">
                <Play size={28} />
                {t("admin.previewUnavailable")}
              </div>
            )}
          </div>
          <div className="admin-preview-title">
            <h2>{getVideoTitle(video, t)}</h2>
          </div>
        </div>
        <div>
          <ReviewVideoInfo
            video={video}
            t={t}
            rejectionReason={rejectionReason}
          />

          {showReviewActions && (
            <ReviewReasonForm
              t={t}
              selectedReason={selectedReason}
              isSubmitting={isSubmitting}
              onReason={onReason}
              customReason={customReason}
              onCustomReason={onCustomReason}
            />
          )}

          {(showReviewActions || showTakeDownAction) && (
            <section className="card">
              <h2>
                {showReviewActions
                  ? t("detail.reviewActions")
                  : t("detail.platformActions")}
              </h2>
              {actionError && (
                <div className="formError" role="alert">
                  {actionError}
                </div>
              )}
              <div className="actions">
                {showReviewActions && (
                  <>
                    <button
                      className="btn pass"
                      disabled={isSubmitting}
                      onClick={() => runAction(onApprove, "approve")}
                    >
                      <Check size={18} />{" "}
                      {submittingAction === "approve"
                        ? t("button.approving")
                        : t("button.approve")}
                    </button>
                    <button
                      className="btn reject"
                      disabled={isSubmitting}
                      onClick={() => runAction(onReject, "reject")}
                    >
                      <X size={18} />{" "}
                      {submittingAction === "reject"
                        ? t("button.rejecting")
                        : t("button.reject")}
                    </button>
                  </>
                )}
                {showTakeDownAction && (
                  <button
                    className="btn reject"
                    disabled={isSubmitting}
                    onClick={() => runAction(onTakeDown, "takeDown")}
                  >
                    <Trash2 size={18} />{" "}
                    {submittingAction === "takeDown"
                      ? t("button.takingDown")
                      : t("button.takeDown")}
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </section>
  );
}
ReviewDetail.propTypes = {
  video: PropTypes.object,
  selectedReason: PropTypes.string,
  onReason: PropTypes.func,
  customReason: PropTypes.string,
  onCustomReason: PropTypes.func,
  onBack: PropTypes.func,
  onApprove: PropTypes.func,
  onReject: PropTypes.func,
  onTakeDown: PropTypes.func,
  canShowActions: PropTypes.bool,
};
export default ReviewDetail;
