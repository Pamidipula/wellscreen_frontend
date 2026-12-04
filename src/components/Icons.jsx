// Inline SVG icon set in the cyan accent color used across the dashboard.

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }

export const PatientsIcon = () => (
  <svg viewBox="0 0 24 24" width="34" height="34" {...S}>
    <circle cx="9" cy="7" r="4" />
    <path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2" />
    <path d="M19 8v6M16 11h6" />
  </svg>
)

export const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" width="34" height="34" {...S}>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </svg>
)

export const StethoscopeIcon = () => (
  <svg viewBox="0 0 24 24" width="34" height="34" {...S}>
    <path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6 6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3" />
    <path d="M8 15v1a6 6 0 0 0 6 6 6 6 0 0 0 6-6v-4" />
    <circle cx="20" cy="10" r="2" />
  </svg>
)

export const HeartPulseIcon = () => (
  <svg viewBox="0 0 24 24" width="34" height="34" {...S}>
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    <path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27" />
  </svg>
)

export const FlaskIcon = () => (
  <svg viewBox="0 0 24 24" width="34" height="34" {...S}>
    <path d="M10 2v7.31L4.66 18.6A2 2 0 0 0 6.4 21.6h11.2a2 2 0 0 0 1.74-3L14 9.31V2" />
    <path d="M8.5 2h7M7 16h10" />
  </svg>
)

export const BedIcon = () => (
  <svg viewBox="0 0 24 24" width="34" height="34" {...S}>
    <path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10" />
    <path d="M2 17h20M6 8v9" />
  </svg>
)

export const SearchIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" {...S}>
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </svg>
)

export const ChevronDown = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" {...S}>
    <path d="m6 9 6 6 6-6" />
  </svg>
)

export const MenuIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" {...S}>
    <path d="M4 6h16M4 12h16M4 18h16" />
  </svg>
)

export const CloseIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" {...S}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
)
