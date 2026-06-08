import React from 'react';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
  children: React.ReactNode;
}

export function GlassCard({
  children,
  className = '',
  hoverable = false,
  ...props
}: GlassCardProps) {
  return (
    <div
      className={`glass-panel p-6 ${
        hoverable ? 'glass-panel-hover' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
