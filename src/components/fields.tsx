import { useEffect, useId, useState, type ReactNode } from 'react';

function parse(text: string): number {
  const t = text.trim().replace(',', '.');
  if (t === '') return Number.NaN;
  // Number() rejects trailing junk like "12abc", unlike parseFloat.
  return Number(t);
}

function show(value: number): string {
  return Number.isFinite(value) ? String(value) : '';
}

interface NumberFieldProps {
  label: ReactNode;
  unit?: string;
  value: number;
  onChange: (value: number) => void;
  error?: string;
  step?: number | 'any';
  min?: number;
  max?: number;
  hint?: ReactNode;
  placeholder?: string;
  disabled?: boolean;
}

/**
 * A number box that keeps what the user typed (even if it is not a valid
 * number yet) and reports NaN for empty or invalid text, so validation can
 * show a clear message instead of silently snapping back.
 */
export function NumberField({
  label,
  unit,
  value,
  onChange,
  error,
  step = 'any',
  min,
  max,
  hint,
  placeholder,
  disabled,
}: NumberFieldProps) {
  const id = useId();
  const [text, setText] = useState(show(value));

  // Follow outside changes (preset picked, slider moved) without
  // overwriting what the user is in the middle of typing.
  useEffect(() => {
    const current = parse(text);
    if (!(Object.is(current, value) || (Number.isNaN(current) && Number.isNaN(value)))) {
      setText(show(value));
    }
  }, [value]);

  return (
    <div className={'field' + (error ? ' has-error' : '')}>
      <label htmlFor={id}>{label}</label>
      <div className="input-unit">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          value={text}
          step={step}
          min={min}
          max={max}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? id + '-err' : undefined}
          onChange={(e) => {
            setText(e.target.value);
            onChange(parse(e.target.value));
          }}
        />
        {unit && <span className="unit">{unit}</span>}
      </div>
      {hint && !error && <div className="hint">{hint}</div>}
      {error && (
        <div className="error" id={id + '-err'} role="alert">
          {error}
        </div>
      )}
    </div>
  );
}

interface SliderFieldProps {
  label: ReactNode;
  value: number;
  onChange: (value: number) => void;
  min: number;
  /** Slider end. The number box accepts up to `max`. */
  sliderMax: number;
  max: number;
  step?: number;
  unit?: string;
  error?: string;
  hint?: ReactNode;
}

/** Slider and number box bound to the same value. */
export function SliderField({
  label,
  value,
  onChange,
  min,
  sliderMax,
  max,
  step = 1,
  unit,
  error,
  hint,
}: SliderFieldProps) {
  const id = useId();
  const top = Math.max(sliderMax, Number.isFinite(value) ? value : 0);
  return (
    <div className={'field slider-field' + (error ? ' has-error' : '')}>
      <div className="label" id={id}>
        {label}
      </div>
      <div className="slider-row">
        <input
          type="range"
          aria-labelledby={id}
          min={min}
          max={top}
          step={step}
          value={Number.isFinite(value) ? Math.min(Math.max(value, min), top) : min}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <NumberField
          label={<span className="sr-only">{label}</span>}
          value={value}
          onChange={onChange}
          step={step}
          min={min}
          max={max}
          unit={unit}
        />
      </div>
      {hint && !error && <div className="hint">{hint}</div>}
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
