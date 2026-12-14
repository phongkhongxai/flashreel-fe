import type { ReviewTableProps } from "./ReviewTable";
import ReviewTable from "./ReviewTable";
import { useTranslation } from "react-i18next";
import { ListFilter } from "lucide-react";
import { statusCodes } from "../../../constants/reviewConfig";
import PropTypes from "prop-types";
function ReviewWorkspace({
  status,
  onStatus,
  videos,
  onOpen,
  isLoading,
  error,
  pageInfo,
  onPage,
  onRetry,
}: Omit<ReviewTableProps, "t" | "i18n"> & {
  onStatus: (status: ReviewTableProps["status"]) => void;
  onPage: (page: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const canGoPrevious = pageInfo.page > 0;
  const canGoNext = !pageInfo.last && pageInfo.page + 1 < pageInfo.totalPages;
  return (
    <>
      <section className="panel admin-review" aria-busy={isLoading}>
        <div className="panelHead">
          <strong>
            <ListFilter size={17} /> {t("table.reviewList")}
          </strong>
          <div className="filters" role="group" aria-label={t("table.status")}>
            {statusCodes.map((key) => (
              <button
                key={key}
                className={status === key ? "chip on" : "chip"}
                aria-pressed={status === key}
                disabled={isLoading}
                onClick={() => onStatus(key)}
              >
                {t(`status.${key}`)}
              </button>
            ))}
          </div>
        </div>
        <ReviewTable
          error={error}
          isLoading={isLoading}
          videos={videos}
          onOpen={onOpen}
          t={t}
          i18n={i18n}
          status={status}
          pageInfo={pageInfo}
          onRetry={onRetry}
        />
        <footer className="pagination">
          <span>
            {t("table.pageInfo", {
              page: pageInfo.page + 1,
              totalPages: pageInfo.totalPages,
              totalElements: pageInfo.totalElements,
            })}
          </span>
          <div>
            <button
              className="btn"
              disabled={isLoading || !canGoPrevious}
              onClick={() => onPage(pageInfo.page - 1)}
            >
              {t("button.previous")}
            </button>
            <button
              className="btn"
              disabled={isLoading || !canGoNext}
              onClick={() => onPage(pageInfo.page + 1)}
            >
              {t("button.next")}
            </button>
          </div>
        </footer>
      </section>
    </>
  );
}
ReviewWorkspace.propTypes = {
  onRetry: PropTypes.func,
  status: PropTypes.string,
  onStatus: PropTypes.func,
  videos: PropTypes.array,
  onOpen: PropTypes.func,
  isLoading: PropTypes.bool,
  error: PropTypes.string,
  pageInfo: PropTypes.shape({
    page: PropTypes.number,
    totalPages: PropTypes.number,
    totalElements: PropTypes.number,
    last: PropTypes.bool,
  }),
  onPage: PropTypes.func,
};
export default ReviewWorkspace;
