import { requestErrorDetails } from "../../../utils/requestError";
import type { UserResponse } from "../../../types/api";
import { useTranslation } from "react-i18next";
import Avatar from "../../../components/Avatar";
import useProfile from "../hooks/useProfile";
import { LogOut } from "lucide-react";
import { Globe } from "lucide-react";
import { updateMyProfile } from "../../../services/userApi";
import { useAppSelector, useAppStore } from "../../../reduxHooks";
import { tokenStore } from "../../../auth/tokenStore";
import {
  consumerRtkApi,
  patchVideos,
  useMyProfileQuery,
} from "../services/consumerRtkApi";
import {
  requestAccountCancellation,
  confirmAccountCancellation,
} from "../../../services/accountApi";
import PropTypes from "prop-types";
import LanguageSelector from "./LanguageSelector";
function Profile({ user, setUser, logout }: { user: (UserResponse & { name: string; avatar?: string }) | null; setUser: (profile: UserResponse) => void; logout: () => Promise<void> }) {
  const { t } = useTranslation();
  const store = useAppStore();
  const { sessionVersion, isAuthenticated } = useAppSelector(
    (state) => state.auth,
  );
  const profileQuery = useMyProfileQuery(
    { sessionVersion },
    { skip: !isAuthenticated },
  );
  const profile = profileQuery.currentData || user;
  const { nav, name, setName, avatar, setAvatar, edit, setEdit } = useProfile({ user });
  return (
    <div className="fr-page fr-profile">
      <span className="fr-eyebrow">{t("consumer.common.yourSpace")}</span>
      <h1>{t("consumer.common.profile")}</h1>
      <div className="fr-profile-card">
        <div className="fr-profile-banner">
          <span>{t("consumer.profile.banner")}</span>
          <div>
            <Avatar
              key={user?.id}
              className="fr-avatar fr-big-avatar"
              name={user?.name}
              src={user?.avatar}
              onRefresh={async () =>
                (await profileQuery.refetch().unwrap()).avatarUrl
              }
            />
            <section>
              <h2>{user?.name}</h2>
              <p>{user?.email}</p>
            </section>
          </div>
        </div>
        <div className="fr-stats">
          <div>
            <b>{profile?.videoCount ?? 0}</b>
            <span>{t("consumer.common.videos")}</span>
          </div>
          <div>
            <b>{profile?.followerCount ?? 0}</b>
            <span>{t("consumer.common.followers")}</span>
          </div>
          <div>
            <b>{profile?.followingCount ?? 0}</b>
            <span>{t("consumer.common.following")}</span>
          </div>
        </div>
        <div className="fr-profile-body">
          <button className="fr-outline" onClick={() => setEdit(!edit)}>
            {t("consumer.common.editProfile")}
          </button>
          {edit && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const generation = tokenStore.getGeneration();
                try {
                  const updated = await updateMyProfile({
                    nickname: name,
                    ...(avatar && { avatarFile: avatar }),
                  });
                  if (generation !== tokenStore.getGeneration()) return;
                  setUser(updated);
                  setEdit(false);
                  patchVideos(store.dispatch, store.getState, (video) => {
                    if (video.authorId === updated.id) {
                      video.author =
                        updated.nickname ||
                        updated.displayName ||
                        updated.username;
                      video.authorNickname = video.author;
                      video.authorAvatar = updated.avatarUrl;
                    }
                  });
                  store.dispatch(
                    consumerRtkApi.util.invalidateTags([
                      { type: "Profile", id: "ME" },
                      { type: "Profile", id: updated.id },
                      { type: "UserVideos", id: updated.id },
                    ]),
                  );
                } catch (error) {
                  window.alert(
                    (requestErrorDetails(error).message ?? "") || t("consumer.profile.updateFailed"),
                  );
                }
              }}
            >
              <label>
                {t("consumer.common.displayName")}
                <input
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label>
                {t("consumer.profile.avatar")}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    let f = e.target.files?.[0];
                    if (f) setAvatar(f);
                  }}
                />
              </label>
              <button className="fr-primary">
                {t("consumer.profile.save")}
              </button>
            </form>
          )}
          <div className="fr-setting">
            <span>
              <Globe size={19} /> {t("language.label")}
            </span>
            <LanguageSelector variant="settings" />
          </div>
          <div className="fr-setting">
            <span>{t("consumer.profile.terms")}</span>
            <span>→</span>
          </div>
          <button
            className="fr-text-button"
            onClick={async () => {
              try {
                await logout();
              } catch {
                window.alert(t("consumer.profile.logoutFailed"));
              }
              nav("/");
            }}
          >
            <LogOut size={17} />
            {t("consumer.profile.logout")}
          </button>
          <button
            className="fr-text-button danger"
            onClick={async () => {
              try {
                await requestAccountCancellation();
                if (window.confirm(t("consumer.profile.cancelConfirm"))) {
                  await confirmAccountCancellation();
                  try {
                    await logout();
                  } catch {}
                  nav("/");
                }
              } catch (error) {
                window.alert(
                  (requestErrorDetails(error).message ?? "") || t("consumer.profile.cancelFailed"),
                );
              }
            }}
          >
            {t("consumer.profile.cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}
Profile.propTypes = {
  user: PropTypes.object,
  setUser: PropTypes.func,
};
export default Profile;
