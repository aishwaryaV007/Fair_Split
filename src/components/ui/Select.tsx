import React from 'react';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: { value: string | number; label: string }[];
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className = '', label, error, options, ...props }, ref) => {
    return (
      <div className="w-full flex flex-col gap-1.5">
        {label && (
          <label className="text-xs font-semibold text-gray-300 uppercase tracking-wider pl-1">
            {label}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            className={`glass-input px-4 py-3 text-sm focus:outline-none w-full bg-[#0a081c] text-white appearance-none cursor-pointer ${
              error ? 'border-brand-rose/60 focus:border-brand-rose' : ''
            } ${className}`}
            style={{
              backgroundImage: `url("data:image/svg+xml;utf8,<svg fill='white' height='24' viewBox='0 0 24 24' width='24' xmlns='http://www.w3.org/2000/svg'><path d='M7 10l5 5 5-5z'/></svg>")`,
              backgroundPosition: 'right 12px center',
              backgroundRepeat: 'no-repeat',
              backgroundSize: '16px',
              paddingRight: '36px',
            }}
            {...props}
          >
            {options.map((opt) => (
              <option
                key={opt.value}
                value={opt.value}
                className="bg-[#0a081c] text-white"
              >
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        {error && (
          <span className="text-xs text-brand-rose pl-1 font-medium">
            {error}
          </span>
        )}
      </div>
    );
  }
);

Select.displayName = 'Select';
