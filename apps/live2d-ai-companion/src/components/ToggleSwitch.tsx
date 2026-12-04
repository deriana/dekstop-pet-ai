interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  ariaLabel?: string;
}

/**
 * Sleek pill toggle switch replacing native browser checkboxes in toolbars & cards.
 */
export function ToggleSwitch({
  checked,
  onChange,
  label,
  ariaLabel,
}: ToggleSwitchProps) {
  return (
    <label className="pill-toggle">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-label={ariaLabel ?? label}
      />
      <span className="pill-toggle-track" aria-hidden="true">
        <span className="pill-toggle-thumb" />
      </span>
      {label && <span className="pill-toggle-label">{label}</span>}
    </label>
  );
}
