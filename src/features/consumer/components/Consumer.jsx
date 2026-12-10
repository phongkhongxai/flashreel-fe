import { useTranslation } from "react-i18next";
import PasswordRecovery from "./PasswordRecovery";
import ConsumerBottomNav from "./ConsumerBottomNav.jsx";
import ConsumerSidebar from "./ConsumerSidebar.jsx";
import styles from "./Consumer.module.css";
import useConsumer from "../hooks/useConsumer.js";
import { Routes } from "react-router-dom";
import { Route } from "react-router-dom";
import { Link } from "react-router-dom";
import Guard from "../components/Guard.jsx";
import Feed from "../components/Feed.jsx";
import Auth from "../components/Auth.jsx";
import Verify from "../components/Verify.jsx";
import Upload from "../components/Upload.jsx";
import UploadStatus from "./UploadStatus.jsx";
import MyVideos from "../components/MyVideos.jsx";
import MyVideoPlayer from "../components/MyVideoPlayer.jsx";
import PublicVideoPlayer from "../components/PublicVideoPlayer.jsx";
import Profile from "../components/Profile.jsx";
import CreatorProfile from "../components/CreatorProfile.jsx";
import Chat, { useChatEnabled } from "./Chat.jsx";
import { useChatConnection } from "./chatConnection";
import Notifications from "./Notifications";
import NotificationLink from "./NotificationLink";
import { useNotificationBadge } from "../hooks/useNotificationBadge";
function Consumer({ theme, toggleTheme }) {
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
            <Route path="/login" element={<Auth {...common} />} />
            <Route path="/register" element={<Auth {...common} register />} />
            <Route path="/verify-email" element={<Verify />} />
            <Route path="/forgot-password" element={<PasswordRecovery />} />
            <Route
              path="/upload"
              element={
                <Guard {...common}>
                  <Upload {...common} />
                </Guard>
              }
            />
            <Route
              path="/my-videos"
              element={
                <Guard {...common}>
                  <MyVideos {...common} />
                </Guard>
              }
            />
            <Route
              path="/my-videos/:id"
              element={
                <Guard {...common}>
                  <MyVideoPlayer />
                </Guard>
              }
            />
            <Route
              path="/my-videos/:id/resubmit"
              element={
                <Guard {...common}>
                  <Upload {...common} resubmit />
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
              <Guard {...common}><Chat key={common.user?.id} user={common.user} connection={connection} /></Guard>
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
