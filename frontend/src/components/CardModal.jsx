import { createContext, useEffect, useRef, useState } from "react";

/** Empty until CardModal commits, then the node beside the close button. */
export const ModalHeaderSlotContext = createContext(null);

/**
 * CardModal Component
 * Reusable modal component for card settings
 * @param {Object} props - Component props
 * @param {boolean} props.isOpen - Whether modal is open
 * @param {Function} props.onClose - Close handler
 * @param {string} props.title - Modal title
 * @param {ReactNode} props.children - Modal content
 * @param {boolean} props.isNested - Whether this is a nested modal (not the top one)
 * @param {number} props.zIndex - Z-index for the modal
 * @param {boolean} [props.compact] - Shorter dialog (confirmations)
 * @param {boolean} [props.large] - About 90% of the viewport (charts)
 */
export const CardModal = ({ isOpen, onClose, title, children, isNested = false, zIndex = 1000, compact = false, large = false }) => {
  const modalRef = useRef(null);
  const overlayRef = useRef(null);
  const [headerSlot, setHeaderSlot] = useState(null);
  const [isClosing, setIsClosing] = useState(false);
  const pointerTriggeredCloseRef = useRef(false);

  // Handle click outside to close
  const handleOverlayClick = (event) => {
    // Only close if clicking directly on overlay, not on modal content
    // Don't close nested modals via overlay click
    if (event.target === overlayRef.current && !isNested && onClose) {
      event.preventDefault();
      event.stopPropagation();
      handleClose();
    }
  };

  // Handle close with animation
  const handleClose = () => {
    if (!onClose) return;
    setIsClosing(true);
    setTimeout(() => {
      setIsClosing(false);
      onClose();
    }, 500); // Match animation duration
  };

  // Block click events on elements below overlay using capture phase
  useEffect(() => {
    if (!isOpen) return;

    const blockClicks = (event) => {
      const t = event.target;
      // Native <select> dropdown options are often rendered outside .modal-container;
      // still belong to a <select> that lives inside the modal — must not preventDefault.
      if (
        t?.tagName === "OPTION" &&
        t.parentElement?.tagName === "SELECT" &&
        modalRef.current?.contains(t.parentElement)
      ) {
        return;
      }
      const selectEl =
        t?.tagName === "SELECT"
          ? t
          : typeof t?.closest === "function"
            ? t.closest("select")
            : null;
      if (
        selectEl &&
        modalRef.current &&
        modalRef.current.contains(selectEl)
      ) {
        return;
      }
      // Allow clicks on modal elements (modal container and its children)
      if (modalRef.current && modalRef.current.contains(t)) {
        return;
      }
      // Allow clicks on overlay itself (for closing)
      if (overlayRef.current && t === overlayRef.current) {
        return;
      }
      // Block all other clicks (elements below overlay)
      event.stopPropagation();
      event.preventDefault();
      event.stopImmediatePropagation();
    };

    // Use capture phase to catch events before they reach elements below
    // Only block mousedown/touchstart to prevent clicks from being registered
    document.addEventListener('mousedown', blockClicks, true);
    document.addEventListener('touchstart', blockClicks, true);

    return () => {
      document.removeEventListener('mousedown', blockClicks, true);
      document.removeEventListener('touchstart', blockClicks, true);
    };
  }, [isOpen]);

  // Prevent body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      setIsClosing(false);
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <ModalHeaderSlotContext.Provider value={headerSlot}>
    <div 
      className={`modal-overlay ${large ? "modal-overlay--large" : ""} ${isClosing ? "closing" : ""} ${isNested ? "nested" : ""}`}
      ref={overlayRef} 
      onPointerDown={(event) => {
        if (event.target === overlayRef.current && !isNested && onClose) {
          pointerTriggeredCloseRef.current = true;
          event.preventDefault();
          event.stopPropagation();
          handleClose();
        }
      }}
      onClick={handleOverlayClick}
      style={{ zIndex }}
    >
      <div 
        className={`modal-container ${large ? "modal-container--large" : ""} ${compact ? "modal-container--compact" : ""} ${isClosing ? "closing" : ""} ${isNested ? "nested" : ""}`}
        ref={modalRef} 
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title">{title}</h2>
          <div className="modal-header__actions">
            <div className="modal-header__slot" ref={setHeaderSlot} />
          {!isNested && (
            <button
              className="modal-close-button"
              style={{ touchAction: "manipulation" }}
              onPointerUp={(e) => {
                if (!onClose) return;
                if (e.pointerType === "touch" || e.pointerType === "pen") {
                  pointerTriggeredCloseRef.current = true;
                  e.preventDefault();
                  e.stopPropagation();
                  handleClose();
                }
              }}
              onClick={(e) => {
                if (pointerTriggeredCloseRef.current) {
                  pointerTriggeredCloseRef.current = false;
                  return;
                }
                handleClose();
              }}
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
          )}
          </div>
        </div>
        <div className="modal-content">{children}</div>
      </div>
    </div>
    </ModalHeaderSlotContext.Provider>
  );
};

