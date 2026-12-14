import type { TFunction } from "i18next";
import type { RejectReasonType } from "../../../types/api";

type ReviewReasonFormProps = {
  t: TFunction;
  selectedReason: RejectReasonType;
  isSubmitting: boolean;
  onReason: (value: RejectReasonType) => void;
  customReason: string;
  onCustomReason: (value: string) => void;
};
import PropTypes from "prop-types";
import { reasonCodes } from "../../../constants/reviewConfig";
export default function ReviewReasonForm({
  t,
  selectedReason,
  isSubmitting,
  onReason,
  customReason,
  onCustomReason,
}: ReviewReasonFormProps) {
  return (
    <section className="card">
      <h2>{t("detail.rejectReason")}</h2>
      <div className="reasons">
        {reasonCodes.map((code) => (
          <button
            key={code}
            className={selectedReason === code ? "reason on" : "reason"}
            aria-pressed={selectedReason === code}
            disabled={isSubmitting}
            onClick={() => onReason(code)}
          >
            {t(`reason.${code}`)}
          </button>
        ))}
      </div>
      <textarea
        className="textarea"
        aria-label={t("admin.rejectionDetails")}
        placeholder={t("admin.rejectionDetails")}
        maxLength={500}
        value={customReason}
        disabled={isSubmitting}
        onChange={(event) => onCustomReason(event.target.value)}
      />
      <p className="note">{t("detail.rejectNote")}</p>
    </section>
  );
}
ReviewReasonForm.propTypes = {
  t: PropTypes.func,
  selectedReason: PropTypes.string,
  isSubmitting: PropTypes.bool,
  onReason: PropTypes.func,
  customReason: PropTypes.string,
  onCustomReason: PropTypes.func,
};
