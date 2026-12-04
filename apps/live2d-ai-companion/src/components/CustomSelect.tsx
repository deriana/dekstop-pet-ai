import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface CustomSelectOption {
  value: string;
  label: string;
  hint?: string;
}

interface CustomSelectProps {
  value: string;
  options: CustomSelectOption[];
  onChange: (value: string) => void;
  ariaLabel?: string;
  compact?: boolean;
  className?: string;
}

interface MenuPosition {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

/**
 * Native-feeling dark dropdown rendered in a fixed portal so it is never
 * clipped by card overflow or stacking contexts, and auto-flips upward near
 * the bottom edge of the window.
 */
export function CustomSelect({
  value,
  options,
  onChange,
  ariaLabel,
  compact = false,
  className = "",
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const selected = options.find((o) => o.value === value) ?? options[0];

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 10;
    const spaceAbove = rect.top - 10;
    const openUpward = spaceBelow < 190 && spaceAbove > spaceBelow;

    const shellTheme = rootRef.current
      ?.closest(".dash-shell")
      ?.getAttribute("data-theme");
    setTheme(shellTheme === "light" ? "light" : "dark");

    setMenuPos({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 160) - 8)),
      width: Math.max(rect.width, compact ? 150 : rect.width),
      ...(openUpward
        ? {
            bottom: window.innerHeight - rect.top + 6,
            maxHeight: Math.min(240, Math.max(120, spaceAbove)),
          }
        : {
            top: rect.bottom + 6,
            maxHeight: Math.min(240, Math.max(120, spaceBelow)),
          }),
    });
  }, [compact]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        rootRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onScrollOrResize = () => updatePosition();

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [open, updatePosition]);

  return (
    <div
      ref={rootRef}
      className={`cselect ${compact ? "is-compact" : ""} ${open ? "is-open" : ""} ${className}`}
    >
      <button
        ref={triggerRef}
        type="button"
        className="cselect-trigger"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="cselect-value">{selected?.label ?? value}</span>
        <svg
          className="cselect-chevron"
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open &&
        menuPos &&
        createPortal(
          <div
            ref={menuRef}
            data-theme={theme}
            className="cselect-menu cselect-portal"
            role="listbox"
            aria-label={ariaLabel}
            style={{
              position: "fixed",
              left: menuPos.left,
              minWidth: menuPos.width,
              maxHeight: menuPos.maxHeight,
              ...(menuPos.top !== undefined
                ? { top: menuPos.top }
                : { bottom: menuPos.bottom }),
            }}
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`cselect-option ${isSelected ? "is-selected" : ""}`}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                >
                  <span className="cselect-option-label">{opt.label}</span>
                  {opt.hint && <span className="cselect-option-hint">{opt.hint}</span>}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}
