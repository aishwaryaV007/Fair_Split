'use client';

import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

interface CopyCodeWidgetProps {
  code: string;
}

export default function CopyCodeWidget({ code }: CopyCodeWidgetProps) {
  const [copied, setCopied] = useState(false);

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy', err);
    }
  };

  return (
    <div className="flex items-center justify-between p-3.5 bg-white/2 hover:bg-white/5 border border-white/5 rounded-2xl transition-all">
      <div className="text-left">
        <p className="text-xs text-gray-400">Share Member Code</p>
        <p className="text-lg font-black uppercase tracking-wider text-white mt-0.5">
          {code}
        </p>
      </div>
      <button
        onClick={copyToClipboard}
        className={`p-2.5 rounded-xl border transition-all active:scale-95 ${
          copied
            ? 'bg-brand-emerald/10 border-brand-emerald/20 text-brand-emerald'
            : 'bg-brand-purple/10 border-brand-purple/20 text-brand-purple hover:bg-brand-purple/15'
        }`}
        title="Copy Member Code"
      >
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      </button>
    </div>
  );
}
