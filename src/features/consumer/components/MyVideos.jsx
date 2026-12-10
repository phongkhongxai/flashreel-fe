import { useTranslation } from "react-i18next";
import useMyVideos from "../hooks/useMyVideos.js";
import { Link } from "react-router-dom";
import MyVideoThumbnail from "./MyVideoThumbnail.jsx";
import { statuses } from "../constants/statuses.js";
function MyVideos() {
  const { t } = useTranslation();
  const { items, filter, setFilter, page, loading, error, loadMore } =
    useMyVideos();
  return (
    <div className="fr-page">
      <span className="fr-eyebrow">{t("consumer.common.yourSpace")}</span>
      <h1>{t("consumer.common.myVideos")}</h1>
      <p>{t("consumer.myVideos.description")}</p>
      <div className="fr-filter">
        {[["ALL", "consumer.myVideos.all"], ...Object.entries(statuses)].map(
          ([v, l]) => (
            <button
              className={filter === v ? "selected" : ""}
              onClick={() => setFilter(v)}
              key={v}
            >
              {t(l)}
            </button>
          ),
        )}
      </div>
      {error && <p className="fr-error">{error}</p>}
      {loading && <p>{t("consumer.common.loading")}</p>}
      <div className="fr-video-list">
        {items
          .filter((v) => filter === "ALL" || v.status === filter)
          .map((v, i) => (
            <article key={v.id}>
              <MyVideoThumbnail video={v} index={i} />
              <div>
                <span className={"fr-status " + v.status}>
                  {t(statuses[v.status], { defaultValue: v.status })}
                </span>
                <h3>
                  <Link to={`/my-videos/${encodeURIComponent(v.id)}`}>
                    {v.title}
                  </Link>
                </h3>
                <small>{t("consumer.myVideos.credit")}</small>
                {v.status === "REJECTED" && (
                  <p className="fr-error">
                    {v.reason}{" "}
                    <Link to={"/my-videos/" + v.id + "/resubmit"}>
                      {t("consumer.myVideos.resubmit")}
                    </Link>
                  </p>
                )}
              </div>
            </article>
          ))}
        {!loading &&
          !error &&
          !items.filter((v) => filter === "ALL" || v.status === filter)
            .length && (
            <div className="fr-empty">
              {t("consumer.common.noVideos")}{" "}
              <Link to="/upload">{t("consumer.myVideos.firstUpload")}</Link>
            </div>
          )}
      </div>
      {page.hasNext && (
        <button className="fr-outline" disabled={loading} onClick={loadMore}>
          {t("consumer.common.loadMore")}
        </button>
      )}
    </div>
  );
}
export default MyVideos;
