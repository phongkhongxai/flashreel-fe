import { useEffect, useState } from "react";
import { useAppSelector } from "../../../reduxHooks";
import { ACCESS_TOKEN_KEY } from "../../../auth/tokenStore";
import { adminSessionApi } from "../services/adminSessionApi";

export function useAdminSession(route = "/admin/login") {
  const { isAuthenticated, sessionVersion } = useAppSelector(
    (state) => state.auth,
  );
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (
        event.storageArea === localStorage &&
        (event.key === ACCESS_TOKEN_KEY || event.key === null)
      )
        setRevision((current) => current + 1);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const result = adminSessionApi.useAdminSessionQuery(
    { sessionVersion, route, revision },
    {
      skip: !isAuthenticated,
      refetchOnMountOrArgChange: true,
    },
  );
  const checking =
    isAuthenticated && (result.isUninitialized || result.isFetching);
  const authorized =
    isAuthenticated &&
    !checking &&
    result.isSuccess &&
    result.currentData?.authorized === true;
  const status =
    result.error && "status" in result.error ? result.error.status : undefined;
  return {
    checking,
    authorized,
    denied: status === 403,
    signedOut: !isAuthenticated || status === 401,
    retry: result.refetch,
  };
}
