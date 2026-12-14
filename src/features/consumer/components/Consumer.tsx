import { lazy, Suspense } from "react";
import type { ThemeProps } from "../../../theme/useTheme";
import { useTranslation } from "react-i18next";
import PasswordRecovery from "./PasswordRecovery";
import ConsumerBottomNav from "./ConsumerBottomNav";
import ConsumerSidebar from "./ConsumerSidebar";
import styles from "./Consumer.module.css";
import useConsumer from "../hooks/useConsumer";
import { Routes } from "react-router-dom";
import { Route } from "react-router-dom";
import { Link } from "react-router-dom";
import Guard from "../components/Guard";
import Feed from "../components/Feed";
import Auth from "../components/Auth";
import Verify from "../components/Verify";
import Upload from "../components/Upload";
import UploadStatus from "./UploadStatus";
import MyVideos from "../components/MyVideos";
import MyVideoPlayer from "../components/MyVideoPlayer";
import PublicVideoPlayer from "../components/PublicVideoPlayer";
import Profile from "../components/Profile";
import CreatorProfile from "../components/CreatorProfile";
import Chat, { useChatEnabled } from "./Chat";
import { useChatConnection } from "./chatConnection";
import Notifications from "./Notifications";
import NotificationLink from "./NotificationLink";
import { useNotificationBadge } from "../hooks/useNotificationBadge";
const SearchPage = lazy(() => import("./SearchPage"));
const SearchReelViewer = lazy(() => import("./SearchReelViewer"));

function Consumer({ theme, toggleTheme }: ThemeProps) {
  const { t } = useTranslation();
  const { loc, requireUser, common } = useConsumer();
  const chatEnabled = useChatEnabled(common.user?.id);
  const connection = useChatConnection(common.user?.id, chatEnabled);
  const notificationCount = useNotificationBadge(common.user?.id);
  const notices = common.user ? <NotificationLink count={notificationCount} /> : null;
  return (
    <div className={`fr ${styles.scope}`}>
      <div className="fr-shell">
        <ConsumerSidebar loc={loc} requireUser={requireUser} chatEnabled={chatEnabled} unread={connection.unread} theme={theme} toggleTheme={toggleTheme} notices={notices} />
        <main className="fr-main">
          <Routes>
            <Route path="/" element={<Feed {...common} chatEnabled={chatEnabled} />} />
            <Route path="/search" element={
              <Suspense fallback={<p className="fr-page" role="status">{t("consumer.common.loading")}</p>}>
                <SearchPage />
              </Suspense>
            } />
            <Route path="/search/reels/:id" element={
              <Guard {...common}>
                <Suspense fallback={<p className="fr-page" role="status">{t("consumer.common.loading")}</p>}>
                  <SearchReelViewer user={common.user} chatEnabled={chatEnabled} />
                </Suspense>
              </Guard>
            } />
            <Route path="/login" element={<Auth {...common} />} />
            <Route path="/register" element={<Auth {...common} register />} />
            <Route path="/verify-email" element={<Verify />} />
            <Route path="/forgot-password" element={<PasswordRecovery />} />
            <Route
              path="/upload"
              element={
                <Guard {...common}>
                  <Upload />
                </Guard>
              }
            />
            <Route
              path="/my-videos"
              element={
                <Guard {...common}>
                  <MyVideos />
                </Guard>
              }
            />
            <Route
              path="/my-videos/:id"
              element={
                <Guard {...common}>
                  <MyVideoPlayer chatEnabled={chatEnabled} />
                </Guard>
              }
            />
            <Route
              path="/my-videos/:id/resubmit"
              element={
                <Guard {...common}>
                  <Upload resubmit />
                </Guard>
              }
            />
            <Route
              path="/users/:userId"
              element={
                <Guard {...common}>
                  <CreatorProfile user={common.user} chatEnabled={chatEnabled} />
                </Guard>
              }
            />
            <Route
              path="/users/:userId/video/:id"
              element={
                <Guard {...common}>
                  <PublicVideoPlayer user={common.user} chatEnabled={chatEnabled} />
                </Guard>
              }
            />
            <Route
              path="/profile"
              element={
                <Guard {...common}>
                  <Profile {...common} />
                </Guard>
              }
            />
            <Route path="/messages/:conversationId?" element={
              <Guard {...common}>{common.user && <Chat key={common.user.id} user={common.user} connection={connection} />}</Guard>
            } />
            <Route path="/notifications" element={<Guard {...common}><Notifications /></Guard>} />
            <Route
              path="*"
              element={
                <div className="fr-page">
                  <h1>{t("consumer.common.notFound")}</h1>
                  <Link to="/">{t("consumer.common.backHome")}</Link>
                </div>
              }
            />
          </Routes>
        </main>
        {loc.pathname.replace(/\/$/, "") !== "/my-videos" && <UploadStatus />}
        <ConsumerBottomNav requireUser={requireUser} chatEnabled={chatEnabled} unread={connection.unread} theme={theme} toggleTheme={toggleTheme} notices={notices} />
      </div>
    </div>
  );
}
export default Consumer;
