import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className = '', label, error, helperText, type = 'text', ...props }, ref) => {
    return (
      <div className="w-full flex flex-col gap-1.5">
        {label && (
          <label className="text-xs font-semibold text-gray-300 uppercase tracking-wider pl-1">
            {label}
          </label>
        )}
        <input
          ref={ref}
          type={type}
          className={`glass-input px-4 py-3 text-sm placeholder-gray-500 focus:outline-none w-full ${
            error ? 'border-brand-rose/60 focus:border-brand-rose' : ''
          } ${className}`}
          {...props}
        />
        {error && (
          <span className="text-xs text-brand-rose pl-1 font-medium">
            {error}
          </span>
        )}
        {!error && helperText && (
          <span className="text-xs text-gray-500 pl-1">
            {helperText}
          </span>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
