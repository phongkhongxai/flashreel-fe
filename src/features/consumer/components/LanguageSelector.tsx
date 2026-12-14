import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import PropTypes from "prop-types";
import styles from "./LanguageSelector.module.css";

export default function LanguageSelector({ variant = "sidebar" }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const options = useRef<(HTMLButtonElement | null)[]>([]);
  const menuId = useId();
  const languages = [
    { code: "vi", label: t("language.vietnamese") },
    { code: "en", label: t("language.english") },
    { code: "zh", label: t("language.chinese") },
  ];
  const language = i18n.resolvedLanguage || i18n.language;
  const selectedIndex = Math.max(
    0,
    languages.findIndex(({ code }) => code === language),
  );
  const current = languages[selectedIndex];

  useEffect(() => {
    if (!open) return;
    options.current[selectedIndex]?.focus();
    const closeOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target instanceof Node ? event.target : null)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open, selectedIndex]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const nextIndex = {
      ArrowDown: (index + 1) % languages.length,
      ArrowUp: (index + languages.length - 1) % languages.length,
      Home: 0,
      End: languages.length - 1,
    }[event.key];
    if (nextIndex !== undefined) {
      event.preventDefault();
      event.stopPropagation();
      options.current[nextIndex]?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  }

  return (
    <div
      className={`${styles.root} ${styles[variant]}`}
      ref={root}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        className={styles.trigger}
        aria-label={`${t("language.label")}: ${current.label}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (["ArrowDown", "ArrowUp"].includes(event.key)) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(true);
            options.current[selectedIndex]?.focus();
          } else if (event.key === "Escape" && open) {
            event.stopPropagation();
            close();
          }
        }}
      >
        <Languages className={styles.icon} size={18} aria-hidden="true" />
        <span className={styles.current} lang={current.code}>
          {current.label}
        </span>
        <ChevronDown className={styles.chevron} size={14} aria-hidden="true" />
      </button>
      {open && (
        <div
          id={menuId}
          className={styles.menu}
          role="listbox"
          aria-label={t("language.label")}
        >
          {languages.map(({ code, label }, index) => (
            <button
              key={code}
              ref={(element) => {
                options.current[index] = element;
              }}
              type="button"
              role="option"
              aria-selected={code === language}
              tabIndex={-1}
              className={styles.option}
              onKeyDown={(event) => handleKeyDown(event, index)}
              onClick={() => {
                i18n.changeLanguage(code);
                close();
              }}
            >
              <span className={styles.optionLabel} lang={code}>
                {label}
              </span>
              <span className={styles.code} aria-hidden="true">
                {code.toUpperCase()}
              </span>
              <Check className={styles.check} size={16} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

LanguageSelector.propTypes = {
  variant: PropTypes.oneOf(["sidebar", "navigation", "settings"]),
};
