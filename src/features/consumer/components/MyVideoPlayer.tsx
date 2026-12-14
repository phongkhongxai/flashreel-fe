import { useAppSelector } from "../../../reduxHooks";
import PublicVideoPlayer from "./PublicVideoPlayer";

export default function MyVideoPlayer({
  chatEnabled,
}: {
  chatEnabled: boolean;
}) {
  const user = useAppSelector((state) => state.auth.user);
  return <PublicVideoPlayer user={user} chatEnabled={chatEnabled} ownerView />;
}
