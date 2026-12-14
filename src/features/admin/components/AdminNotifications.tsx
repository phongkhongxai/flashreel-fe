import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { request } from "../../../services/httpClient";
import { formatDateTime } from "../../../utils/formatters";
import "./AdminNotifications.css";

type Recipient = { id: string; username: string; nickname?: string };
type Campaign = { id: string; recipientId?: string; content: string; delivered: number; createdAt: string; completedAt?: string };

const path = "/admin/notification-campaigns";

export default function AdminNotifications() {
  const { t, i18n } = useTranslation();
  const label = (key: string, values?: { count: number }) => t("notifications." + key, values);
  const [audience, setAudience] = useState("user");
  const [prefix, setPrefix] = useState("");
  const [recipient, setRecipient] = useState<Recipient | null>(null);
  const [matches, setMatches] = useState<Recipient[]>([]);
  const [content, setContent] = useState("");
  const [campaigns, setCampaigns] = useState<Campaign[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [sendError, setSendError] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [reload, setReload] = useState(0);
  const draft = useRef<{ id: string; key: string } | null>(null);
  const busy = useRef(false);
  const hasPending = campaigns?.some((row) => !row.completedAt) ?? false;

  useEffect(() => {
    if (audience !== "user" || !prefix.trim() || recipient) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const found = await request<Recipient[]>(path + "/recipients", {
          query: { prefix: prefix.trim() },
        });
        if (active) {
          setMatches(found);
          setSearchError(false);
        }
      } catch {
        if (active) setSearchError(true);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [audience, prefix, recipient]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const rows = await request<Campaign[]>(path);
        if (active) {
          setCampaigns(rows);
          setLoadError(false);
        }
      } catch {
        if (active) setLoadError(true);
      }
    }
    void load();
    const interval = hasPending ? setInterval(load, 2000) : undefined;
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [reload, hasPending]);

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || !content.trim() || (audience === "user" && !recipient))
      return;
    if (audience === "all" && !confirm) {
      setConfirm(true);
      return;
    }
    const payload = {
      audience,
      content: content.trim(),
      recipientId: audience === "user" ? recipient?.id : undefined,
      confirmed: audience === "all" ? confirm : undefined,
    };
    const key = JSON.stringify(payload);
    if (draft.current?.key !== key)
      draft.current = { id: crypto.randomUUID(), key };
    busy.current = true;
    setSending(true);
    setSendError(false);
    try {
      const row = await request<Campaign>(path, {
        method: "POST",
        body: { ...payload, id: draft.current.id },
      });
      setCampaigns((rows) => [
        row,
        ...(rows ?? []).filter((item) => item.id !== row.id),
      ]);
      setContent("");
      setPrefix("");
      setRecipient(null);
      setMatches([]);
      setConfirm(false);
      draft.current = null;
    } catch {
      setSendError(true);
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  return (
    <div className="admin-notifications admin-workspace">
      <form className="panel admin-form" onSubmit={send}>
        <h2>{t("admin.composeNotification")}</h2>
        <fieldset disabled={sending}>
          <label>
            {label("adminAudience")}
            <select
              value={audience}
              onChange={(event) => {
                setAudience(event.target.value);
                setConfirm(false);
              }}
            >
              <option value="user">{label("adminSingle")}</option>
              <option value="all">{label("adminAll")}</option>
            </select>
          </label>
          {audience === "user" && (
            <>
              <label>
                {label("adminSearch")}
                <input
                  value={prefix}
                  maxLength={50}
                  onChange={(event) => {
                    setPrefix(event.target.value);
                    setRecipient(null);
                    setMatches([]);
                    setSearchError(false);
                  }}
                />
              </label>
              {!recipient && matches.length > 0 && (
                <ul className="admin-notice-recipients">
                  {matches.map((row) => (
                    <li key={row.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setRecipient(row);
                          setPrefix("@" + row.username);
                        }}
                      >
                        @{row.username}
                        {row.nickname && " · " + row.nickname}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {searchError && <p role="alert">{label("failed")}</p>}
            </>
          )}
          <label>
            {label("adminContent")}
            <textarea
              required
              maxLength={500}
              value={content}
              onChange={(event) => {
                setContent(event.target.value);
                setConfirm(false);
              }}
            />
          </label>
          <small className="admin-character-count">{content.length}/500</small>
          {confirm && (
            <p className="admin-confirm" role="status">
              {label("adminConfirm")}
            </p>
          )}
          {sendError && (
            <p className="formError" role="alert">
              {label("failed")}
            </p>
          )}
          <div className="admin-notice-actions">
            {confirm && (
              <button
                className="btn"
                type="button"
                onClick={() => setConfirm(false)}
              >
                {t("chat.cancel")}
              </button>
            )}
            <button
              type="submit"
              className="btn primary"
              disabled={!content.trim() || (audience === "user" && !recipient)}
            >
              {label(
                sending
                  ? "adminSending"
                  : confirm
                    ? "adminBroadcast"
                    : "adminSend",
              )}
            </button>
          </div>
        </fieldset>
      </form>
      <section className="panel">
        <h2>{label("adminRecent")}</h2>
        {loadError && (
          <p role="alert">
            {label("failed")}{" "}
            <button
              className="btn"
              onClick={() => setReload((value) => value + 1)}
            >
              {label("refresh")}
            </button>
          </p>
        )}
        {!campaigns && !loadError && <p role="status">{label("loading")}</p>}
        {campaigns?.length === 0 && <p>{label("empty")}</p>}
        {campaigns?.map((row) => (
          <article key={row.id}>
            <p>{row.content}</p>
            <small>
            {label(row.recipientId ? "adminSingle" : "adminAll")} ·{" "}
              {label(row.completedAt ? "adminCompleted" : "adminSending")} ·{" "}
              {label("adminDelivered", { count: row.delivered })}
            </small>
          {row.createdAt && <small><time dateTime={row.createdAt}>{formatDateTime(row.createdAt, i18n.resolvedLanguage)}</time></small>}
          </article>
        ))}
      </section>
    </div>
  );
}
