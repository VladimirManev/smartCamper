import { useEffect, useMemo, useState } from "react";
import { renderHelpMarkdown } from "../utils/renderHelpMarkdown";

export function HelpDocScreen({ doc, onClose }) {
  const [lang, setLang] = useState(doc.en ? "en" : "bg");

  useEffect(() => {
    setLang(doc.en ? "en" : "bg");
  }, [doc]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const markdown = doc[lang] || doc.en || doc.bg || "";
  const html = useMemo(() => renderHelpMarkdown(markdown), [markdown]);
  const hasBoth = Boolean(doc.bg && doc.en);

  return (
    <div className="help-screen" role="dialog" aria-label={doc.title}>
      <div className="help-screen__header">
        <h2 className="help-screen__title">{doc.title}</h2>
        {hasBoth ? (
          <div className="help-docs__lang" role="group" aria-label="Language">
            <button
              type="button"
              className={lang === "en" ? "is-active" : ""}
              onClick={() => setLang("en")}
            >
              EN
            </button>
            <button
              type="button"
              className={lang === "bg" ? "is-active" : ""}
              onClick={() => setLang("bg")}
            >
              BG
            </button>
          </div>
        ) : null}
        <button
          type="button"
          className="modal-close-button"
          onClick={onClose}
          aria-label="Close"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
      <div className="help-screen__body">
        <article
          className="help-doc"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
    </div>
  );
}
