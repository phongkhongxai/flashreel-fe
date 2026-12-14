import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
export default function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation();
  const map: Record<string, string> = {
    UNDER_REVIEW: "pending",
    REVIEWING: "pending",
    APPROVED: "pass",
    REJECTED: "reject",
    DELETED: "deleted",
    TAKEN_DOWN: "deleted",
  };
  const className = map[status] || map.UNDER_REVIEW;
  return <span className={`badge ${className}`}>{t(`status.${status}`)}</span>;
}

StatusBadge.propTypes = { status: PropTypes.string };
