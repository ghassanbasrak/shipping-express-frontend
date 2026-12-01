import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import useJwtAuth from "./services/jwt/useJwtAuth";
import { useAppSelector } from "app/store/hooks";
import { selectUser } from "./user/store/userSlice";

/** Refresh server-owned balances when an account summary is entered, never on render. */
export default function useRefreshAccountOnEntry(onRefreshed?: () => void) {
  const auth = useJwtAuth();
  const latest = useRef(auth);
  latest.current = auth;
  const afterRefresh = useRef(onRefreshed);
  afterRefresh.current = onRefreshed;
  const user = useAppSelector(selectUser);
  const location = useLocation();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (user.role !== "user" || !user.id) return;
    let active = true;
    setFailed(false);
    void latest.current
      .getUser()
      .then(() => {
        if (active) afterRefresh.current?.();
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [user.id, user.role, location.pathname]);
  return failed;
}
