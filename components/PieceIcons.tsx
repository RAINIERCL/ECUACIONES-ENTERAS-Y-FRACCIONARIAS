import React from 'react';

interface IconProps {
  className?: string;
  label?: string;
}

/**
 * Cobalt blue turned pawn matching the 3D LatheGeometry positive x piece.
 */
export const PositivePawnIcon: React.FC<IconProps> = ({ className = 'w-10 h-10' }) => (
  <svg
    viewBox="0 0 48 56"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="pawnBlueBody" x1="12" y1="0" x2="36" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#1D4ED8" />
        <stop offset="32%" stopColor="#60A5FA" />
        <stop offset="68%" stopColor="#2563EB" />
        <stop offset="100%" stopColor="#1E3A8A" />
      </linearGradient>
      <radialGradient id="pawnBlueHead" cx="38%" cy="30%" r="65%">
        <stop offset="0%" stopColor="#93C5FD" />
        <stop offset="45%" stopColor="#2563EB" />
        <stop offset="100%" stopColor="#1E3A8A" />
      </radialGradient>
    </defs>
    {/* Contact shadow */}
    <ellipse cx="24" cy="51.5" rx="15.5" ry="2.8" fill="#0F172A" fillOpacity="0.16" />
    {/* Flared weighted pedestal base */}
    <path
      d="M9 48.5C9 45.2 12 43.2 14 42.2L15.4 39.2H32.6L34 42.2C36 43.2 39 45.2 39 48.5C39 50.2 36.8 51.2 24 51.2C11.2 51.2 9 50.2 9 48.5Z"
      fill="url(#pawnBlueBody)"
      stroke="#1E3A8A"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    {/* Base bevel highlight */}
    <ellipse cx="24" cy="44.2" rx="11.5" ry="1.6" fill="#93C5FD" fillOpacity="0.32" />
    {/* Tapered stem */}
    <path
      d="M15.8 39.5C17.8 33.2 18.8 27.8 18.8 23.2H29.2C29.2 27.8 30.2 33.2 32.2 39.5H15.8Z"
      fill="url(#pawnBlueBody)"
      stroke="#1E3A8A"
      strokeWidth="1.1"
    />
    {/* Turned double collar ring */}
    <rect
      x="15.2"
      y="20.6"
      width="17.6"
      height="3.2"
      rx="1.6"
      fill="url(#pawnBlueBody)"
      stroke="#1E3A8A"
      strokeWidth="1.1"
    />
    <rect x="17" y="19" width="14" height="1.9" rx="0.95" fill="#60A5FA" fillOpacity="0.9" />
    {/* Crown sphere head */}
    <circle
      cx="24"
      cy="12.2"
      r="8.4"
      fill="url(#pawnBlueHead)"
      stroke="#1E3A8A"
      strokeWidth="1.2"
    />
    {/* Specular highlight */}
    <ellipse
      cx="20.7"
      cy="8.9"
      rx="2.9"
      ry="1.8"
      transform="rotate(-28 20.7 8.9)"
      fill="#FFFFFF"
      fillOpacity="0.62"
    />
    {/* Subtle x emblem */}
    <text
      x="24"
      y="35.6"
      textAnchor="middle"
      fontSize="10"
      fontWeight="800"
      fill="#FFFFFF"
      fillOpacity="0.92"
      fontFamily="ui-sans-serif, system-ui, sans-serif"
    >
      x
    </text>
  </svg>
);

/**
 * Porcelain ivory turned pawn matching the 3D LatheGeometry negative x piece.
 */
export const NegativePawnIcon: React.FC<IconProps> = ({ className = 'w-10 h-10' }) => (
  <svg
    viewBox="0 0 48 56"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="pawnWhiteBody" x1="11" y1="0" x2="37" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#CBD5E1" />
        <stop offset="30%" stopColor="#FFFFFF" />
        <stop offset="70%" stopColor="#F1F5F9" />
        <stop offset="100%" stopColor="#94A3B8" />
      </linearGradient>
      <radialGradient id="pawnWhiteHead" cx="38%" cy="30%" r="65%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="58%" stopColor="#E2E8F0" />
        <stop offset="100%" stopColor="#94A3B8" />
      </radialGradient>
    </defs>
    {/* Contact shadow */}
    <ellipse cx="24" cy="51.5" rx="15.5" ry="2.8" fill="#0F172A" fillOpacity="0.16" />
    {/* Flared weighted pedestal base */}
    <path
      d="M9 48.5C9 45.2 12 43.2 14 42.2L15.4 39.2H32.6L34 42.2C36 43.2 39 45.2 39 48.5C39 50.2 36.8 51.2 24 51.2C11.2 51.2 9 50.2 9 48.5Z"
      fill="url(#pawnWhiteBody)"
      stroke="#475569"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    {/* Base bevel highlight */}
    <ellipse cx="24" cy="44.2" rx="11.2" ry="1.5" fill="#FFFFFF" fillOpacity="0.7" />
    {/* Tapered stem */}
    <path
      d="M15.8 39.5C17.8 33.2 18.8 27.8 18.8 23.2H29.2C29.2 27.8 30.2 33.2 32.2 39.5H15.8Z"
      fill="url(#pawnWhiteBody)"
      stroke="#475569"
      strokeWidth="1.4"
    />
    {/* Turned double collar ring */}
    <rect
      x="15.2"
      y="20.6"
      width="17.6"
      height="3.2"
      rx="1.6"
      fill="url(#pawnWhiteBody)"
      stroke="#475569"
      strokeWidth="1.3"
    />
    <rect x="17" y="19" width="14" height="1.9" rx="0.95" fill="#FFFFFF" stroke="#64748B" strokeWidth="0.9" />
    {/* Crown sphere head */}
    <circle
      cx="24"
      cy="12.2"
      r="8.4"
      fill="url(#pawnWhiteHead)"
      stroke="#475569"
      strokeWidth="1.5"
    />
    {/* Glossy highlight */}
    <ellipse
      cx="20.7"
      cy="8.9"
      rx="2.9"
      ry="1.8"
      transform="rotate(-28 20.7 8.9)"
      fill="#FFFFFF"
      fillOpacity="0.9"
    />
    {/* Subtle -x emblem */}
    <text
      x="24"
      y="35.6"
      textAnchor="middle"
      fontSize="9.2"
      fontWeight="800"
      fill="#334155"
      fontFamily="ui-sans-serif, system-ui, sans-serif"
    >
      −x
    </text>
  </svg>
);

/**
 * Beveled crimson 3D isometric cube matching the positive constant block.
 */
export const PositiveCubeIcon: React.FC<IconProps> = ({ className = 'w-10 h-10', label = '+' }) => (
  <svg
    viewBox="0 0 56 56"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="redTop" x1="12" y1="8" x2="44" y2="24" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FCA5A5" />
        <stop offset="50%" stopColor="#EF4444" />
        <stop offset="100%" stopColor="#DC2626" />
      </linearGradient>
      <linearGradient id="redLeft" x1="8" y1="18" x2="28" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#EF4444" />
        <stop offset="100%" stopColor="#B91C1C" />
      </linearGradient>
      <linearGradient id="redRight" x1="28" y1="18" x2="48" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#DC2626" />
        <stop offset="100%" stopColor="#7F1D1D" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="28" cy="50" rx="18" ry="3.2" fill="#0F172A" fillOpacity="0.16" />
    {/* Top face */}
    <path
      d="M28 6.5L47.5 17.5L28 28.5L8.5 17.5L28 6.5Z"
      fill="url(#redTop)"
      stroke="#991B1B"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    {/* Left face */}
    <path
      d="M8.5 17.5L28 28.5V49.2L8.5 38.2V17.5Z"
      fill="url(#redLeft)"
      stroke="#991B1B"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    {/* Right face */}
    <path
      d="M47.5 17.5L28 28.5V49.2L47.5 38.2V17.5Z"
      fill="url(#redRight)"
      stroke="#7F1D1D"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    {/* Recessed bevel panel highlights */}
    <path
      d="M28 10.5L41.5 17.5L28 24.5L14.5 17.5L28 10.5Z"
      fill="#FFFFFF"
      fillOpacity="0.14"
      stroke="#FECACA"
      strokeOpacity="0.45"
      strokeWidth="0.9"
    />
    <path
      d="M11.6 22.8L24.8 30.2V43.8L11.6 36.4V22.8Z"
      fill="#FFFFFF"
      fillOpacity="0.06"
      stroke="#FCA5A5"
      strokeOpacity="0.3"
      strokeWidth="0.8"
    />
    {/* Value / symbol on left isometric face */}
    {label.includes('/') ? (() => {
      const clean = label.replace('−', '');
      const [num, den] = clean.split('/');
      return (
        <g transform="skewY(29) translate(0, -10.5)">
          <text x="18.2" y="31.5" textAnchor="middle" fontSize="8" fontWeight="900" fill="#FFFFFF" fontFamily="ui-sans-serif, system-ui, sans-serif">{num}</text>
          <line x1="13" y1="33.4" x2="23.4" y2="33.4" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
          <text x="18.2" y="41.4" textAnchor="middle" fontSize="8" fontWeight="900" fill="#FFFFFF" fontFamily="ui-sans-serif, system-ui, sans-serif">{den}</text>
        </g>
      );
    })() : (
      <text
        x="18.2"
        y="37.2"
        textAnchor="middle"
        fontSize={label.length > 2 ? '8.5' : '11.5'}
        fontWeight="900"
        fill="#FFFFFF"
        transform="skewY(29) translate(0, -10.5)"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {label}
      </text>
    )}
    {/* Bright top symbol */}
    {label.includes('/') ? (() => {
      const clean = label.replace('−', '');
      const [num, den] = clean.split('/');
      return (
        <g>
          <text x="28" y="15.8" textAnchor="middle" fontSize="7.4" fontWeight="900" fill="#FFFFFF" fillOpacity="0.95" fontFamily="ui-sans-serif, system-ui, sans-serif">{num}</text>
          <line x1="23.8" y1="17.3" x2="32.2" y2="17.3" stroke="#FFFFFF" strokeOpacity="0.95" strokeWidth="1.2" strokeLinecap="round" />
          <text x="28" y="24.2" textAnchor="middle" fontSize="7.4" fontWeight="900" fill="#FFFFFF" fillOpacity="0.95" fontFamily="ui-sans-serif, system-ui, sans-serif">{den}</text>
        </g>
      );
    })() : (
      <text
        x="28"
        y="20.6"
        textAnchor="middle"
        fontSize={label.length > 2 ? '9.5' : '12'}
        fontWeight="900"
        fill="#FFFFFF"
        fillOpacity="0.92"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {label}
      </text>
    )}
  </svg>
);

/**
 * Beveled emerald green 3D isometric cube matching the negative constant block.
 */
export const NegativeCubeIcon: React.FC<IconProps> = ({ className = 'w-10 h-10', label = '−' }) => (
  <svg
    viewBox="0 0 56 56"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="greenTop" x1="12" y1="8" x2="44" y2="24" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#6EE7B7" />
        <stop offset="50%" stopColor="#10B981" />
        <stop offset="100%" stopColor="#059669" />
      </linearGradient>
      <linearGradient id="greenLeft" x1="8" y1="18" x2="28" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#10B981" />
        <stop offset="100%" stopColor="#047857" />
      </linearGradient>
      <linearGradient id="greenRight" x1="28" y1="18" x2="48" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#059669" />
        <stop offset="100%" stopColor="#064E3B" />
      </linearGradient>
    </defs>
    {/* Ground shadow */}
    <ellipse cx="28" cy="50" rx="18" ry="3.2" fill="#0F172A" fillOpacity="0.16" />
    {/* Top face */}
    <path
      d="M28 6.5L47.5 17.5L28 28.5L8.5 17.5L28 6.5Z"
      fill="url(#greenTop)"
      stroke="#065F46"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    {/* Left face */}
    <path
      d="M8.5 17.5L28 28.5V49.2L8.5 38.2V17.5Z"
      fill="url(#greenLeft)"
      stroke="#065F46"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    {/* Right face */}
    <path
      d="M47.5 17.5L28 28.5V49.2L47.5 38.2V17.5Z"
      fill="url(#greenRight)"
      stroke="#064E3B"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    {/* Recessed bevel panel highlights */}
    <path
      d="M28 10.5L41.5 17.5L28 24.5L14.5 17.5L28 10.5Z"
      fill="#FFFFFF"
      fillOpacity="0.14"
      stroke="#A7F3D0"
      strokeOpacity="0.45"
      strokeWidth="0.9"
    />
    <path
      d="M11.6 22.8L24.8 30.2V43.8L11.6 36.4V22.8Z"
      fill="#FFFFFF"
      fillOpacity="0.06"
      stroke="#6EE7B7"
      strokeOpacity="0.3"
      strokeWidth="0.8"
    />
    {/* Value / symbol on left isometric face */}
    {label.includes('/') ? (() => {
      const hasNeg = label.startsWith('−');
      const clean = label.replace('−', '');
      const [num, den] = clean.split('/');
      return (
        <g transform="skewY(29) translate(0, -10.5)">
          {hasNeg && (
            <text x="11.2" y="36" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#FFFFFF" fontFamily="ui-sans-serif, system-ui, sans-serif">−</text>
          )}
          <text x={hasNeg ? '19.8' : '18.2'} y="31.5" textAnchor="middle" fontSize="8" fontWeight="900" fill="#FFFFFF" fontFamily="ui-sans-serif, system-ui, sans-serif">{num}</text>
          <line x1={hasNeg ? '15' : '13'} y1="33.4" x2={hasNeg ? '24.6' : '23.4'} y2="33.4" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
          <text x={hasNeg ? '19.8' : '18.2'} y="41.4" textAnchor="middle" fontSize="8" fontWeight="900" fill="#FFFFFF" fontFamily="ui-sans-serif, system-ui, sans-serif">{den}</text>
        </g>
      );
    })() : (
      <text
        x="18.2"
        y="37.2"
        textAnchor="middle"
        fontSize={label.length > 2 ? '8.5' : '11.5'}
        fontWeight="900"
        fill="#FFFFFF"
        transform="skewY(29) translate(0, -10.5)"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {label}
      </text>
    )}
    {/* Bright top symbol */}
    {label.includes('/') ? (() => {
      const clean = label.replace('−', '');
      const [num, den] = clean.split('/');
      return (
        <g>
          <text x="28" y="15.8" textAnchor="middle" fontSize="7.4" fontWeight="900" fill="#FFFFFF" fillOpacity="0.95" fontFamily="ui-sans-serif, system-ui, sans-serif">{num}</text>
          <line x1="23.8" y1="17.3" x2="32.2" y2="17.3" stroke="#FFFFFF" strokeOpacity="0.95" strokeWidth="1.2" strokeLinecap="round" />
          <text x="28" y="24.2" textAnchor="middle" fontSize="7.4" fontWeight="900" fill="#FFFFFF" fillOpacity="0.95" fontFamily="ui-sans-serif, system-ui, sans-serif">{den}</text>
        </g>
      );
    })() : (
      <text
        x="28"
        y="20.6"
        textAnchor="middle"
        fontSize={label.length > 2 ? '9.5' : '12'}
        fontWeight="900"
        fill="#FFFFFF"
        fillOpacity="0.92"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {label}
      </text>
    )}
  </svg>
);
