import type { ReactNode } from 'react';

function Svg({ children, size = 18 }: { children: ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export const IconGrid = () => <Svg><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></Svg>;
export const IconArchive = () => <Svg><rect x="3" y="4" width="18" height="5" rx="1.5" /><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9" /><path d="M10 13h4" /></Svg>;
export const IconLayers = () => <Svg><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 13 9 5 9-5" /></Svg>;
export const IconLogout = () => <Svg><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="M10 17l-5-5 5-5" /><path d="M5 12h11" /></Svg>;
export const IconSearch = () => <Svg size={16}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></Svg>;
export const IconPlus = ({ size = 18 }: { size?: number }) => <Svg size={size}><path d="M12 5v14M5 12h14" /></Svg>;
export const IconX = () => <Svg><path d="M6 6l12 12M18 6 6 18" /></Svg>;
export const IconCheck = ({ size = 16 }: { size?: number }) => <Svg size={size}><path d="m5 12 5 5 9-10" /></Svg>;
export const IconUp = () => <Svg size={16}><path d="m6 15 6-6 6 6" /></Svg>;
export const IconDown = () => <Svg size={16}><path d="m6 9 6 6 6-6" /></Svg>;
export const IconLeft = () => <Svg size={16}><path d="m15 6-6 6 6 6" /></Svg>;
export const IconRight = () => <Svg size={16}><path d="m9 6 6 6-6 6" /></Svg>;
export const IconTrash = () => <Svg size={16}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></Svg>;
export const IconCalendar = ({ size = 14 }: { size?: number }) => <Svg size={size}><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></Svg>;
export const IconRestore = () => <Svg size={16}><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></Svg>;
export const IconKey = () => <Svg size={16}><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9M17 6l3 3" /></Svg>;
export const IconFilter = () => <Svg size={16}><path d="M4 5h16l-6 7.5V19l-4-2v-4.5L4 5Z" /></Svg>;
export const IconGrip = () => <Svg size={16}><circle cx="9" cy="6" r="1" /><circle cx="15" cy="6" r="1" /><circle cx="9" cy="12" r="1" /><circle cx="15" cy="12" r="1" /><circle cx="9" cy="18" r="1" /><circle cx="15" cy="18" r="1" /></Svg>;
