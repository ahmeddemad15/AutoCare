// TODO: Temporary auth for local testing - remove before merging with Ahmed's auth
import { useContext } from "react";
import { TempCenterAuthContext } from "./TempCenterAuthContext";

export function useTempCenterAuth() {
  const context = useContext(TempCenterAuthContext);
  if (!context) {
    throw new Error(
      "useTempCenterAuth must be used inside TempCenterAuthProvider",
    );
  }
  return context;
}
