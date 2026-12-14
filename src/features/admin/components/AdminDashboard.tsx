import type { ThemeProps } from "../../../theme/useTheme";
import useAdminDashboard from "../hooks/useAdminDashboard";
import { useTranslation } from "react-i18next";
import AdminLayout from "./AdminLayout";
import ReviewWorkspace from "../components/ReviewWorkspace";
import ReviewDetail from "../components/ReviewDetail";
function AdminDashboard({ theme, toggleTheme }: ThemeProps) {
  const { t } = useTranslation();
  const {
    view,
    setView,
    status,
    selectedReason,
    setSelectedReason,
    customReason,
    setCustomReason,
    detailMode,
    search,
    setSearch,
    isLoadingVideos,
    videoError,
    setCurrentPage,
    pageInfo,
    selectedVideo,
    filteredVideos,
    reload,
    changeStatus,
    openDetail,
    approveVideo,
    rejectVideo,
    takeDownVideo,
  } = useAdminDashboard();
  return (
    <AdminLayout
      title={t(view === "detail" ? "nav.detail" : "nav.review")}
      theme={theme}
      toggleTheme={toggleTheme}
      search={search}
      onSearch={view === "review" ? setSearch : undefined}
      onReview={() => setView("review")}
    >
      {view === "review" && (
        <ReviewWorkspace
          status={status}
          onStatus={changeStatus}
          videos={filteredVideos}
          onOpen={openDetail}
          isLoading={isLoadingVideos}
          error={videoError}
          pageInfo={pageInfo}
          onPage={setCurrentPage}
          onRetry={reload}
        />
      )}
      {view === "detail" && (
        <ReviewDetail
          video={selectedVideo}
          selectedReason={selectedReason}
          onReason={setSelectedReason}
          customReason={customReason}
          onCustomReason={setCustomReason}
          onBack={() => setView("review")}
          onApprove={approveVideo}
          onReject={rejectVideo}
          onTakeDown={takeDownVideo}
          canShowActions={detailMode === "review"}
        />
      )}
    </AdminLayout>
  );
}
export default AdminDashboard;
