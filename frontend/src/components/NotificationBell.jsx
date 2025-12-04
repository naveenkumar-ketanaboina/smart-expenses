import { useEffect, useState } from "react";
import { fetchNotifications, markNotificationsRead } from "../api/notifications";

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const load = async () => {
    try {
      setLoading(true);
      const data = await fetchNotifications();
      setNotifications(data);
    } catch (err) {
      console.error("Failed to load notifications", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleOpen = async () =>{
    if (!open) {
      // opening: mark as read
      try {
        await markNotificationsRead();
        setNotifications((prev) =>
          prev.map((n) => ({ ...n, is_read: true }))
        );
      } catch (err) {
        console.error("Failed to mark notifications read", err);
      }
    }
    setOpen((prev) => !prev);
  };

  return (
    <div style={{ position: "relative" }}>
      <button
        type="button"
        className="secondary"
        onClick={toggleOpen}
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          gap: 6,
        }}
      >
        <span role="img" aria-label="notifications">
          🔔
        </span>
        {unreadCount > 0 && (
          <span
            style={{
              background: "#ef4444",
              color: "white",
              borderRadius: "999px",
              padding: "0 6px",
              fontSize: 10,
            }}
          >
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          style={{
            position: "absolute",
            right: 0,
            marginTop: 8,
            width: 320,
            maxHeight: 360,
            overflowY: "auto",
            background: "#020617",
            borderRadius: 12,
            border: "1px solid rgba(148,163,184,0.5)",
            padding: 12,
            zIndex: 50,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: 8,
            }}
          >
            <strong style={{ fontSize: 13 }}>Notifications</strong>
            <button
              type="button"
              className="secondary"
              style={{ fontSize: 11, padding: "2px 8px" }}
              onClick={load}
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <p className="text-muted" style={{ fontSize: 12 }}>
              Loading...
            </p>
          ) : notifications.length === 0 ? (
            <p className="text-muted" style={{ fontSize: 12 }}>
              No notifications yet.
            </p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {notifications.map((n) => (
                <li
                  key={n.id}
                  style={{
                    padding: "6px 4px",
                    borderBottom:
                      "1px dashed rgba(148,163,184,0.35)",
                  }}
                >
                  <div
                    style={{
                      fontSize: 12,
                      color: n.is_read ? "#cbd5f5" : "#e5e7eb",
                    }}
                  >
                    {n.message}
                  </div>
                  <div
                    style={{
                      fontSize: 10,
                      color: "#9ca3af",
                      marginTop: 2,
                    }}
                  >
                    {n.group_name && (
                      <span>Group: {n.group_name} · </span>
                    )}
                    {new Date(n.created_at).toLocaleString()}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}