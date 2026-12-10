// Ícones em traço (SVG inline), decorativos: o texto/aria-label do botão diz o que fazem.
const base = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export const Logo = ({ size = 24 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 112 112" aria-hidden="true">
    <rect width="112" height="112" rx="26" fill="#ff8fa6" />
    <circle cx="50" cy="50" r="25" fill="none" stroke="#15121f" strokeWidth="9" />
    <path d="M69 69l17 17" stroke="#15121f" strokeWidth="10" strokeLinecap="round" />
    <path d="M40 40l14 10-14 10z" fill="#15121f" />
    <rect x="57" y="40" width="4" height="20" rx="2" fill="#15121f" />
  </svg>
);
export const SearchIcon = () => <svg {...base} width={18} height={18}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>;
export const Heart = ({ filled }: { filled?: boolean }) => (
  <svg {...base} width={20} height={20} fill={filled ? "currentColor" : "none"}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>
);
export const Check = () => <svg {...base} width={20} height={20} strokeWidth={2.4}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
export const Back = () => <svg {...base} width={16} height={16} strokeWidth={2.2}><path d="M15 5l-7 7 7 7" /></svg>;
export const Bell = () => <svg {...base}><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 21h4" /></svg>;
export const Grid = () => <svg {...base}><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></svg>;
export const Sliders = () => <svg {...base}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>;
export const Sun = () => <svg {...base} width={20} height={20}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>;
export const Moon = () => <svg {...base} width={20} height={20}><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" /></svg>;
