import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useParams } from "react-router-dom";
import { useAppSelector } from "../../../reduxHooks";
import { useVideoQuery } from "../services/consumerRtkApi";
function useUpload({ resubmit }: { resubmit: boolean }) {
  const { t } = useTranslation();
  const nav = useNavigate(),
    { id } = useParams(),
    [title, setTitle] = useState(""),
    [file, setFile] = useState<File | null>(null),
    [url, setUrl] = useState(""),
    [error, setError] = useState("");
  const sessionVersion = useAppSelector((state) => state.auth.sessionVersion);
  const existing = useVideoQuery(
    { id: id ?? "", sessionVersion },
    { skip: !resubmit || !id },
  );
  useEffect(() => {
    if (existing.currentData) setTitle(existing.currentData.title || "");
  }, [existing.currentData?.id]);
  useEffect(() => {
    if (existing.error) setError(existing.error.message ?? t("consumer.errors.action"));
  }, [existing.error, t]);
  useEffect(() => {
    if (!file) {
      setUrl("");
      return;
    }
    let u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  const pick = (f?: File) => {
    if (!f) return;
    setError("");
    if (!/\.(mp4|mov)$/i.test(f.name)) {
      setError(t("consumer.upload.fileType"));
      return;
    }
    if (f.size > 300 * 1024 * 1024) {
      setError(t("consumer.upload.fileSize"));
      return;
    }
    setFile(f);
  };
  return {
    nav,
    id,
    title,
    setTitle,
    file,
    url,
    error,
    setError,
    pick,
  };
}
export default useUpload;
