import type { LibrarySound } from "../../../services/soundApi";
import type { useSoundPreview } from "../../../services/useSoundLibrary";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSoundLibrary } from "../../../services/useSoundLibrary";
import "./SoundMixer.css";

export default function SoundMixer({
  sound,
  setSound,
  preview,
  original,
  music,
  setOriginal,
  setMusic,
  play,
}: { sound: LibrarySound | null; setSound: (sound: LibrarySound | null) => void; preview: ReturnType<typeof useSoundPreview>; original: number; music: number; setOriginal: (volume: number) => void; setMusic: (volume: number) => void; play: () => void }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  return (
    <fieldset className="fr-sound-mixer">
      <legend>{t("sounds.title")}</legend>
      <div className="fr-sound-selection">
        <span>{sound?.title ?? t("sounds.originalOnly")}</span>
        <button
          type="button"
          className="fr-outline"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {t("sounds.choose")}
        </button>
        {sound && (
          <button
            type="button"
            className="fr-outline"
            onClick={() => setSound(null)}
          >
            {t("sounds.clear")}
          </button>
        )}
      </div>
      {open && (
        <SoundPicker
          search={search}
          setSearch={setSearch}
          choose={(row) => {
            setSound(row);
            setOpen(false);
          }}
        />
      )}
      {sound && (
        <>
          <label className="fr-sound-level">
            <span>{t("sounds.original")}</span>
            <span className="fr-sound-value" aria-hidden="true">{original}%</span>
            <input
              type="range"
              min="0"
              max="100"
              value={original}
              aria-valuetext={original + "%"}
              onChange={(event) => setOriginal(Number(event.target.value))}
            />
          </label>
          <label className="fr-sound-level">
            <span>{t("sounds.music")}</span>
            <span className="fr-sound-value" aria-hidden="true">{music}%</span>
            <input
              type="range"
              min="0"
              max="100"
              value={music}
              aria-valuetext={music + "%"}
              onChange={(event) => setMusic(Number(event.target.value))}
            />
          </label>
          {preview.loading && (
            <small role="status">{t("sounds.loading")}</small>
          )}
          {preview.failed && (
            <div role="alert">
              {t("sounds.failed")}{" "}
              <button
                type="button"
                className="fr-outline"
                onClick={preview.retry}
              >
                {t("sounds.retry")}
              </button>
            </div>
          )}
          {preview.url && (
            <button type="button" className="fr-outline" onClick={play}>
              {t("sounds.previewMix")}
            </button>
          )}
        </>
      )}
    </fieldset>
  );
}

function SoundPicker({ search, setSearch, choose }: { search: string; setSearch: (query: string) => void; choose: (sound: LibrarySound) => void }) {
  const { t } = useTranslation();
  const list = useSoundLibrary(false, search);
  return (
    <div className="fr-sound-picker">
      <input
        aria-label={t("sounds.search")}
        placeholder={t("sounds.search")}
        maxLength={100}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {list.loading && <small role="status">{t("sounds.loading")}</small>}
      {!list.loading && !list.failed && list.rows.length === 0 && (
        <p>{t("sounds.empty")}</p>
      )}
      <ul>
        {list.rows.map((row) => (
          <li key={row.id}>
            <button type="button" onClick={() => choose(row)}>
              {row.title}
            </button>
          </li>
        ))}
      </ul>
      {list.failed && (
        <button
          type="button"
          className="fr-outline"
          onClick={() => list.load(list.cursor)}
        >
          {t("sounds.retry")}
        </button>
      )}
      {!list.failed && list.cursor && (
        <button
          type="button"
          className="fr-outline"
          disabled={list.loading}
          onClick={() => list.load(list.cursor)}
        >
          {t("consumer.common.loadMore")}
        </button>
      )}
    </div>
  );
}
