import type { LibrarySound } from "../../../services/soundApi";
import { useTranslation } from "react-i18next";
import useUpload from "../hooks/useUpload";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  FileVideo,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../../../reduxHooks";
import { submitConsumerUpload } from "../services/uploadSlice";
import PropTypes from "prop-types";
import { useRef, useState } from "react";
import { useSoundPreview } from "../../../services/useSoundLibrary";
import useMixPlayback from "../hooks/useMixPlayback";
import SoundMixer from "./SoundMixer";
import styles from "./VideoStudio.module.css";
function Upload({ resubmit = false }) {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const [sound, setSound] = useState<LibrarySound | null>(null);
  const [original, setOriginal] = useState(100);
  const [music, setMusic] = useState(35);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const videoPreview = useRef<HTMLVideoElement>(null);
  const audioPreview = useRef<HTMLAudioElement>(null);
  const preview = useSoundPreview(sound?.id);
  const enableMix = useMixPlayback(
    videoPreview,
    audioPreview,
    preview.url,
    sound ? original : 100,
    music,
  );
  const sessionVersion = useAppSelector((state) => state.auth.sessionVersion);
  const isSubmitting = useAppSelector(
    (state) => state.consumerUpload.status === "uploading",
  );
  const { nav, id, title, setTitle, file, url, error, setError, pick } =
    useUpload({
      resubmit,
    });
  return (
    <div className={`fr-page ${styles.page}`}>
      <Link className={styles.back} to={resubmit ? "/my-videos" : "/"}>
        <ArrowLeft size={16} />
        {t("consumer.common.back")}
      </Link>
      <header className={styles.heading}>
        <h1>
          {resubmit
            ? t("consumer.upload.resubmit")
            : t("consumer.upload.title")}
        </h1>
      </header>
      <form
        className={styles.uploadGrid}
        onSubmit={(e) => {
          e.preventDefault();
          if (!resubmit && !file) {
            setError(t("consumer.upload.required"));
            return;
          }
          if (error || isSubmitting || !title.trim() || (resubmit && !id))
            return;
          const media =
            resubmit && id
              ? { videoId: id, file: file ?? undefined }
              : file
                ? { file }
                : null;
          if (!media) return;
          dispatch(
            submitConsumerUpload({
              ...media,
              title: title.trim(),
              sessionVersion,
              soundMix:
                sound && file
                  ? {
                      soundId: sound.id,
                      originalVolume: original,
                      musicVolume: music,
                    }
                  : undefined,
            }),
          );
          nav("/my-videos");
        }}
      >
        <section
          className={`${styles.panel} ${styles.mediaPanel}`}
          data-dragging={dragging}
          aria-labelledby="video-file-title"
          onDragOver={(e) => e.preventDefault()}
          onDragEnter={(e) => {
            if (e.dataTransfer.types.includes("Files")) setDragging(true);
          }}
          onDragLeave={(e) => {
            if (
              !(e.relatedTarget instanceof Node) ||
              !e.currentTarget.contains(e.relatedTarget)
            )
              setDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pick(e.dataTransfer.files[0]);
          }}
        >
          <h2 id="video-file-title">{t("consumer.upload.videoFile")}</h2>
          {url ? (
            <div className={styles.preview}>
              <video
                ref={videoPreview}
                src={url}
                controls
                playsInline
                preload="metadata"
                onPointerDown={enableMix}
                onKeyDown={enableMix}
                onPlay={enableMix}
                onLoadedMetadata={(e) => {
                  let d = e.currentTarget.duration;
                  if (d < 5 || d > 180) setError(t("consumer.upload.duration"));
                }}
                onError={() => setError(t("consumer.upload.unreadable"))}
              />
            </div>
          ) : (
            <div className={styles.dropzone}>
              <span className={styles.symbol}>
                <UploadCloud size={27} />
              </span>
              <button
                type="button"
                className={styles.primary}
                onClick={() => fileInput.current?.click()}
              >
                {t("consumer.upload.chooseFile")}
              </button>
              <p>
                {t(
                  resubmit
                    ? "consumer.upload.keepVideo"
                    : "consumer.upload.drop",
                )}
              </p>
            </div>
          )}
          <input
            ref={fileInput}
            hidden
            type="file"
            accept="video/mp4,video/quicktime,.mov"
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {file && (
            <div className={styles.fileRow}>
              <FileVideo size={19} aria-hidden="true" />
              <span title={file.name}>{file.name}</span>
              <button
                type="button"
                className={styles.secondary}
                onClick={() => fileInput.current?.click()}
              >
                {t("consumer.upload.changeFile")}
              </button>
            </div>
          )}
          <small className={styles.muted}>{t("consumer.upload.formats")}</small>
        </section>
        <section
          className={`${styles.panel} ${styles.details}`}
          aria-labelledby="video-details-title"
        >
          <h2 id="video-details-title">{t("consumer.upload.details")}</h2>
          <label className={styles.titleField}>
            <span>{t("consumer.upload.videoTitle")}</span>
            <small aria-hidden="true">{title.length}/60</small>
            <input
              required
              maxLength={60}
              aria-describedby="upload-hashtag-help"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("consumer.upload.placeholder")}
            />
          </label>
          <p id="upload-hashtag-help" className={styles.hashtagHelp}>
            {t("consumer.upload.hashtagHelp", { example: "#nauan" })}
          </p>
          <audio
            ref={audioPreview}
            src={preview.url}
            preload="auto"
            loop
            hidden
          />
          {file && (
            <SoundMixer
              sound={sound}
              setSound={(next) => {
                videoPreview.current?.pause();
                setSound(next);
              }}
              preview={preview}
              original={original}
              music={music}
              setOriginal={setOriginal}
              setMusic={setMusic}
              play={() => {
                enableMix();
                const video = videoPreview.current;
                if (!video) return;
                if (video.paused)
                  void video
                    .play()
                    .catch(() => setError(t("consumer.upload.unreadable")));
                else video.pause();
              }}
            />
          )}
          <div className={styles.note}>
            <ShieldCheck size={18} aria-hidden="true" />
            {t("consumer.upload.reviewNote")}
          </div>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <button
            className={styles.primary}
            type="submit"
            disabled={
              isSubmitting || !!error || !title.trim() || (!resubmit && !file)
            }
          >
            {isSubmitting
              ? t("consumer.upload.submitting")
              : resubmit
                ? t("consumer.upload.resubmitReview")
                : t("consumer.upload.submitReview")}{" "}
            <ArrowUpRight size={17} aria-hidden="true" />
          </button>
        </section>
      </form>
    </div>
  );
}
Upload.propTypes = {
  resubmit: PropTypes.bool,
};
export default Upload;
