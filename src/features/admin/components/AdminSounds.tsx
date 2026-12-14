import { requestErrorDetails } from "../../../utils/requestError";
import type { FormEvent } from "react";
import type { LibrarySound } from "../../../services/soundApi";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { addSound, setSoundEnabled } from "../../../services/soundApi";
import {
  useSoundLibrary,
  useSoundPreview,
} from "../../../services/useSoundLibrary";
import "./AdminSounds.css";

const maxBytes = 20 * 1024 * 1024;

function Preview({ id }: { id: string }) {
  const { t } = useTranslation();
  const preview = useSoundPreview(id, true);
  if (preview.failed)
    return (
      <button type="button" onClick={preview.retry}>
        {t("sounds.retry")}
      </button>
    );
  if (preview.loading)
    return <small role="status">{t("sounds.loading")}</small>;
  return <audio src={preview.url} controls preload="metadata" />;
}

export default function AdminSounds() {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [updating, setUpdating] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [error, setError] = useState("");
  const list = useSoundLibrary(true, query);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploading || !file || !title.trim()) return;
    if (file.size > maxBytes) {
      setError(t("sounds.fileLimit"));
      return;
    }
    const form = event.currentTarget;
    setUploading(true);
    setError("");
    try {
      await addSound(title.trim(), file);
      setTitle("");
      setFile(null);
      form.reset();
      if (query) setQuery("");
      else void list.load();
    } catch (error) {
      setError(requestErrorDetails(error).message || t("sounds.failed"));
    } finally {
      setUploading(false);
    }
  }

  async function toggle(row: LibrarySound) {
    setUpdating(row.id);
    setError("");
    try {
      const changed = await setSoundEnabled(row.id, !row.enabled);
      list.setRows((rows) =>
        rows.map((item) => (item.id === row.id ? changed : item)),
      );
    } catch (error) {
      setError(requestErrorDetails(error).message || t("sounds.failed"));
    } finally {
      setUpdating(null);
    }
  }

  return (
    <div className="admin-sounds admin-workspace">
      <form className="panel admin-form" onSubmit={upload}>
        <h2>{t("sounds.add")}</h2>
        <label>
          {t("sounds.name")}
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={100}
            required
            disabled={uploading}
          />
        </label>
        <label>
          {t("sounds.audioFile")}
            <span className="admin-file-control" data-disabled={uploading}>
              <span className="btn">{t("admin.chooseSoundFile")}</span>
              <span className="admin-file-name">{file?.name || t("admin.noSoundFile")}</span>
              <input
                aria-label={t("sounds.audioFile")}
                type="file"
                accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac"
                required
                disabled={uploading}
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            </span>
        </label>
        <small>{t("admin.soundLimit")}</small>
        <button
          className="btn primary"
          type="submit"
          disabled={uploading || !file || !title.trim()}
        >
          {t(uploading ? "sounds.uploading" : "sounds.add")}
        </button>
        {error && (
          <p className="formError" role="alert">
            {error}
          </p>
        )}
      </form>
      <section className="panel">
        <h2>{t("admin.soundList")}</h2>
        <input
          aria-label={t("sounds.search")}
          placeholder={t("sounds.search")}
          maxLength={100}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {list.loading && <p role="status">{t("sounds.loading")}</p>}
        {!list.loading && !list.failed && !list.rows.length && (
          <p>{t("sounds.empty")}</p>
        )}
        <ul>
          {list.rows.map((row) => (
            <li key={row.id}>
              <strong>{row.title}</strong>
              <small>
                {t(row.enabled ? "sounds.active" : "sounds.archived")} ·{" "}
                {Math.floor(row.durationSeconds / 60)}:
                {String(Math.floor(row.durationSeconds % 60)).padStart(2, "0")}
              </small>
              <div className="admin-sound-actions">
                <button
                  className="btn"
                  type="button"
                  aria-expanded={playing === row.id}
                  onClick={() =>
                    setPlaying((id) => (id === row.id ? null : row.id))
                  }
                >
                  {t("sounds.preview")}
                </button>
                <button
                  className="btn"
                  type="button"
                  disabled={updating !== null}
                  onClick={() => void toggle(row)}
                >
                  {t(row.enabled ? "sounds.archive" : "sounds.restore")}
                </button>
              </div>
              {playing === row.id && <Preview id={row.id} />}
            </li>
          ))}
        </ul>
        {list.failed && (
          <button
            className="btn"
            type="button"
            onClick={() => list.load(list.cursor)}
          >
            {t("sounds.retry")}
          </button>
        )}
        {!list.failed && list.cursor && (
          <button
            className="btn"
            type="button"
            disabled={list.loading}
            onClick={() => list.load(list.cursor)}
          >
            {t("consumer.common.loadMore")}
          </button>
        )}
      </section>
    </div>
  );
}
