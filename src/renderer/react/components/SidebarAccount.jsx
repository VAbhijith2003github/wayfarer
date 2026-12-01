import React, { useEffect, useState } from "react";
import { useWorkspace } from "../state/WorkspaceContext";

export function SidebarAccount() {
  const ctx = useWorkspace();
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const user = ctx.cloudAccountUser;
  const sync = ctx.state?.cloudWorkspaceSync;
  const enabled = Boolean(user && sync?.enabled && sync.uid === user.uid);
  const connection = ctx.cloudConnection;
  const offline = !online || (enabled && connection === "offline");
  let status = offline ? "Offline" : "Online";
  let tone = offline ? "offline" : "online";
  if (online && enabled) {
    const labels = {
      live: "Online · Up to date",
      pending: "Online · Changes pending",
      connecting: "Online · Syncing",
      idle: "Online · Connecting",
      quota: "Online · Sync paused",
      disconnected: "Sync needs attention",
    };
    status = labels[connection] ?? status;
    if (["quota", "disconnected"].includes(connection)) tone = "attention";
  }
  const name = user?.displayName || user?.email?.split("@")[0] || (user ? "Your account" : "Not signed in");
  return (
    <button type="button" className="sidebar-account" data-page="settings"
      aria-label={`${user?.email || "Sign in to Wayfarer"}. ${status}. Open account settings`}>
      <span className="sidebar-account-avatar" aria-hidden="true">{user ? name[0].toUpperCase() : "W"}</span>
      <span className="sidebar-account-copy">
        <strong title={name}>{name}</strong>
        <span className="sidebar-account-email" title={user?.email || "Sign in to sync"}>{user?.email || "Sign in to sync"}</span>
        <span className="sidebar-account-status" data-status={tone} role="status">
          <i aria-hidden="true" />{status}
        </span>
      </span>
      <span className="sidebar-account-chevron" aria-hidden="true">›</span>
    </button>
  );
}
