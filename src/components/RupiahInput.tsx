import React from 'react';
import { formatRupiahInput, sanitizeRupiahDigits } from '../utils/format';

interface RupiahInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    'value' | 'onChange' | 'type' | 'inputMode'
  > {
  value: string;
  onChangeValue: (rawDigits: string) => void;
  allowNegative?: boolean;
}

export const RupiahInput: React.FC<RupiahInputProps> = ({
  value,
  onChangeValue,
  allowNegative = false,
  onFocus,
  onBlur,
  placeholder = '0',
  ...rest
}) => {
  const displayValue = formatRupiahInput(value, allowNegative);

  return (
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      placeholder={placeholder}
      value={displayValue}
      onFocus={(e) => {
        if (value === '0' || value === '-0') {
          onChangeValue('');
        }
        onFocus?.(e);
      }}
      onBlur={(e) => {
        onBlur?.(e);
      }}
      onChange={(e) => {
        const sanitized = sanitizeRupiahDigits(e.target.value, allowNegative);
        onChangeValue(sanitized);
      }}
    />
  );
};
