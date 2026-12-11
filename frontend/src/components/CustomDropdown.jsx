import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";

/**
 * CustomDropdown Component
 * Custom dropdown component that matches app design and prevents iOS zoom issues.
 * A short tap selects an option. A slide scrolls the list and does not select.
 * After a tap, the leftover click is swallowed so it does not hit controls under the menu.
 *
 * @param {Object} props - Component props
 * @param {string} props.value - Currently selected value
 * @param {Function} props.onChange - Change handler (receives new value)
 * @param {Array} props.options - Array of options: [{ value, label }] or [string]
 * @param {string} props.placeholder - Placeholder text (optional)
 * @param {string} props.className - Additional CSS classes (optional)
 * @param {boolean} props.disabled - Whether dropdown is disabled (optional)
 */
export const CustomDropdown = ({
  value,
  onChange,
  options = [],
  placeholder = "Select...",
  className = "",
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const buttonRef = useRef(null);
  const pointerTriggeredToggleRef = useRef(false);
  const suppressClickThroughRef = useRef(false);
  const optionPointerRef = useRef(null);

  // After selecting an option, swallow the leftover click/pointerup that would
  // otherwise hit whatever was under the menu.
  useEffect(() => {
    if (!suppressClickThroughRef.current) {
      return undefined;
    }

    const swallow = (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (typeof event.stopImmediatePropagation === "function") {
        event.stopImmediatePropagation();
      }
      suppressClickThroughRef.current = false;
    };

    document.addEventListener("click", swallow, true);
    document.addEventListener("pointerup", swallow, true);
    document.addEventListener("mouseup", swallow, true);

    const timer = window.setTimeout(() => {
      suppressClickThroughRef.current = false;
      document.removeEventListener("click", swallow, true);
      document.removeEventListener("pointerup", swallow, true);
      document.removeEventListener("mouseup", swallow, true);
    }, 400);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("click", swallow, true);
      document.removeEventListener("pointerup", swallow, true);
      document.removeEventListener("mouseup", swallow, true);
    };
  }, [isOpen]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [isOpen]);

  // Close dropdown on escape key
  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
    }

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  // Normalize options: handle both [{ value, label }] and [string] formats
  const normalizedOptions = options.map((option) => {
    if (typeof option === "string") {
      return { value: option, label: option };
    }
    return option;
  });

  // Find selected option label
  const selectedOption = normalizedOptions.find((opt) => opt.value === value);
  const displayText = selectedOption ? selectedOption.label : placeholder;

  const handleToggle = () => {
    if (!disabled) {
      setIsOpen((open) => !open);
    }
  };

  const handleSelect = (optionValue) => {
    if (onChange) {
      onChange(optionValue);
    }
    suppressClickThroughRef.current = true;
    setIsOpen(false);
  };

  const handleOptionPointerDown = (event) => {
    if (disabled) return;
    if (event.button !== undefined && event.button !== 0) return;
    optionPointerRef.current = {
      x: event.clientX,
      y: event.clientY,
      id: event.pointerId,
    };
  };

  const handleOptionPointerUp = (event, optionValue) => {
    if (disabled) return;
    const start = optionPointerRef.current;
    optionPointerRef.current = null;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (dx * dx + dy * dy > 64) return;
    event.preventDefault();
    event.stopPropagation();
    handleSelect(optionValue);
  };

  // Open in the middle of the modal (the right panel on the tablet), not the screen.
  const [menuBox, setMenuBox] = useState(null);
  useLayoutEffect(() => {
    if (!isOpen) {
      setMenuBox(null);
      return undefined;
    }

    const place = () => {
      const anchor =
        buttonRef.current?.closest(".tablet-embedded-panel") ||
        buttonRef.current?.closest(".modal-container");
      const rect = anchor
        ? anchor.getBoundingClientRect()
        : { top: 0, left: 0, width: window.innerWidth, height: window.innerHeight };
      const width = Math.max(140, rect.width * 0.5);
      setMenuBox({
        top: rect.top + rect.height / 2,
        left: rect.left + rect.width / 2,
        maxHeight: Math.max(140, Math.min(rect.height * 0.68, 352)),
        width,
      });
    };

    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [isOpen]);

  return (
    <div className={`custom-dropdown-wrapper ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        className={`custom-dropdown-button ${disabled ? "disabled" : ""} ${isOpen ? "open" : ""}`}
        style={{ touchAction: "manipulation" }}
        onPointerUp={(e) => {
          if (disabled) return;
          if (e.pointerType === "touch" || e.pointerType === "pen") {
            pointerTriggeredToggleRef.current = true;
            handleToggle();
          }
        }}
        onClick={() => {
          if (pointerTriggeredToggleRef.current) {
            pointerTriggeredToggleRef.current = false;
            return;
          }
          handleToggle();
        }}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className="custom-dropdown-text">{displayText}</span>
        <svg
          className={`custom-dropdown-arrow ${isOpen ? "open" : ""}`}
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
        >
          <path
            d="M6 9L1 4h10z"
            fill="var(--color-accent-blue)"
            stroke="var(--color-accent-blue)"
            strokeWidth="0.5"
          />
        </svg>
      </button>

      {isOpen &&
        menuBox &&
        createPortal(
          <div
            className="custom-dropdown-menu custom-dropdown-menu--center"
            ref={dropdownRef}
            role="listbox"
            style={{
              top: menuBox.top,
              left: menuBox.left,
              width: menuBox.width,
              maxWidth: menuBox.width,
              minWidth: menuBox.width,
              maxHeight: menuBox.maxHeight,
            }}
            onPointerDown={(event) => {
              event.stopPropagation();
            }}
          >
            {normalizedOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`custom-dropdown-option ${
                  option.value === value ? "selected" : ""
                }`}
                style={{ touchAction: "pan-y" }}
                role="option"
                aria-selected={option.value === value}
                onPointerDown={handleOptionPointerDown}
                onPointerUp={(event) => handleOptionPointerUp(event, option.value)}
                onPointerCancel={() => {
                  optionPointerRef.current = null;
                }}
              >
                {option.label}
              </button>
            ))}
          </div>,
          document.body
        )}
    </div>
  );
};
