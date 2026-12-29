'use client';

import React from 'react';
import { ArrowRight } from 'lucide-react';

interface FlowButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  text?: string;
  size?: 'sm' | 'md';
}

export function FlowButton({
  text = 'Modern Button',
  size = 'md',
  className = '',
  ...props
}: FlowButtonProps) {
  const paddingClass = size === 'sm' ? 'px-6 py-1.5 text-xs' : 'px-8 py-3 text-sm';

  return (
    <button
      {...props}
      className={`group relative flex items-center justify-center gap-1 overflow-hidden rounded-[100px] border-[1.5px] border-white/35 bg-transparent ${paddingClass} font-semibold text-white cursor-pointer transition-all duration-[600ms] ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-transparent hover:text-black hover:rounded-[12px] active:scale-[0.95] disabled:opacity-40 disabled:pointer-events-none ${className}`}
    >
      {/* Left arrow */}
      <ArrowRight
        className="absolute w-4 h-4 left-[-25%] stroke-white fill-none z-[9] group-hover:left-3.5 group-hover:stroke-black transition-all duration-[800ms] ease-[cubic-bezier(0.34,1.56,0.64,1)]"
      />

      {/* Text */}
      <span className="relative z-[1] -translate-x-2.5 group-hover:translate-x-2.5 transition-all duration-[800ms] ease-out whitespace-nowrap">
        {text}
      </span>

      {/* Expanding Circle */}
      <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-[50%] opacity-0 group-hover:w-[240px] group-hover:h-[240px] group-hover:opacity-100 transition-all duration-[800ms] ease-[cubic-bezier(0.19,1,0.22,1)]"></span>

      {/* Right arrow */}
      <ArrowRight
        className="absolute w-4 h-4 right-3.5 stroke-white fill-none z-[9] group-hover:right-[-25%] group-hover:stroke-black transition-all duration-[800ms] ease-[cubic-bezier(0.34,1.56,0.64,1)]"
      />
    </button>
  );
}
