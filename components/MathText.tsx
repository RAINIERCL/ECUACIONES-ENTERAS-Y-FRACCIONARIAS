import React, { useLayoutEffect, useRef, useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { convertToLatex } from '../utils/fractionUtils';

/**
 * Renders a crisp textbook vertical fraction (numerator / horizontal bar / denominator)
 * with optional sign and variable suffix vertically centered on the horizontal bar axis.
 */
export const StackedFraction: React.FC<{
  num: string | number;
  den: string | number;
  sign?: string;
  suffix?: string;
  className?: string;
  barClassName?: string;
}> = ({ num, den, sign = '', suffix = '', className = '', barClassName = 'bg-current' }) => (
  <span className={`inline-flex items-center gap-[1px] align-middle leading-none ${className}`}>
    {sign && <span className="mr-[1px] leading-none">{sign}</span>}
    <span className="inline-flex flex-col items-center justify-center leading-none mx-[1px]">
      <span className="text-[0.72em] font-black leading-[1] pb-[1px]">{num}</span>
      <span className={`w-full min-w-[0.75em] h-[1.8px] rounded-full ${barClassName}`} />
      <span className="text-[0.72em] font-black leading-[1] pt-[1px]">{den}</span>
    </span>
    {suffix && <span className="ml-[2px] italic font-extrabold leading-none">{suffix}</span>}
  </span>
);

/**
 * Formats any plain value string (e.g. "5/6", "−2/3", "3", "x") using a real horizontal fraction bar.
 */
export const MathValue: React.FC<{
  value: string;
  sign?: string;
  suffix?: string;
  className?: string;
}> = ({ value, sign = '', suffix = '', className = '' }) => {
  if (value.includes('/')) {
    const [num, den] = value.split('/');
    return <StackedFraction num={num} den={den} sign={sign} suffix={suffix} className={className} />;
  }
  return (
    <span className={className}>
      {sign}
      {value}
      {suffix}
    </span>
  );
};

/**
 * Renders a full equation string using bundled KaTeX (works offline & inside iframes,
 * zero CDN dependency). Guarantees stacked horizontal fractions with `x` centered
 * at the exact middle height of the horizontal fraction bar.
 */
export const KatexEquation: React.FC<{
  equation: string;
  displayMode?: boolean;
  className?: string;
}> = ({ equation, displayMode = false, className = '' }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const [fallback, setFallback] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    try {
      setFallback(false);
      katex.render(convertToLatex(equation || ''), el, {
        throwOnError: false,
        displayMode,
        trust: false,
        strict: false,
      });
    } catch {
      setFallback(true);
    }
  }, [equation, displayMode]);

  if (fallback) {
    return <RichMathText text={equation || ''} className={className} />;
  }

  return <span ref={ref} className={`inline-block align-middle leading-none ${className}`} />;
};

/**
 * Automatically replaces every plain "a/b" or "-a/bx" fraction inside a normal sentence
 * with a clean horizontal-bar textbook fraction where sign and `x` sit at bar height.
 */
export const RichMathText: React.FC<{ text: string; className?: string }> = ({ text, className = '' }) => {
  if (!text.includes('/')) {
    return <span className={className}>{text}</span>;
  }

  const parts = text.split(/([−-]?\d+\/\d+[a-zA-Z]?)/g);
  return (
    <span className={`inline-flex flex-wrap items-center gap-[2px] align-middle ${className}`}>
      {parts.map((part, idx) => {
        const match = part.match(/^([−-]?)(\d+)\/(\d+)([a-zA-Z]?)$/);
        if (match) {
          const [, sign, num, den, suffix] = match;
          return <StackedFraction key={idx} sign={sign} num={num} den={den} suffix={suffix} />;
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </span>
  );
};
