/** One simple line style for every icon. Icons are decoration: the words beside them carry the meaning. */
const PATHS = {
  spark: 'M11 4l1.8 5.2L18 11l-5.2 1.8L11 18l-1.8-5.2L4 11l5.2-1.8zM18.5 15.5v5M16 18h5',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  tag: 'M4 4h8l8 8-8 8-8-8zM8 8h.01',
  chat: 'M4 5h16v11H10l-5 4v-4H4z',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',
  building: 'M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3',
  coins: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15 8.5c-1-1-5.500-1.200-5.500 1.200S15 11.800 15 14.300 10 16.500 9 15.500M12 6v12',
  percent: 'M18 6L6 18M7.500 5.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM16.500 14.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  key: 'M8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM11 12l8-8M16 7l3 3',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  pie: 'M12 3v9h9a9 9 0 1 1-9-9zM16 3.500A9 9 0 0 1 20.500 8H16z',
  bell: 'M6 16V10a6 6 0 0 1 12 0v6l2 2H4zM10 21h4',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  heart: 'M12 20S4 15.400 4 9.500A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.500C20 15.400 12 20 12 20z',
  pin: 'M12 21s-7-6.500-7-11.500a7 7 0 0 1 14 0C19 14.500 12 21 12 21zM12 7a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  next: 'M9 5l7 7-7 7',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
  factory: 'M3 21V11l6 4v-4l6 4V4h6v17zM8 18h2M14 18h2',
  shop: 'M4 10.500V21h16V10.500M3 10l2-6h14l2 6zM9.500 21v-6h5v6',
  bed: 'M3 19V6M3 15.500h18V19M21 15.500V13a3 3 0 0 0-3-3h-8v5.500M6.500 9.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z',
  layers: 'M12 3l9 5-9 5-9-5zM3 12.500l9 5 9-5M3 17l9 5 9-5',
  grid: 'M4 4h6.500v6.500H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z',
  list: 'M4 6h16M4 12h16M4 18h16',
  dots: 'M5.500 10.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zM12 10.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zM18.500 10.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z',
  download: 'M12 3v12M7 10.500l5 5 5-5M4 20h16',
  area: 'M4 4h16v16H4zM4 10h4M4 15h4M10 20v-4M15 20v-4',
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>;
}

/** An icon in a soft coloured circle. */
export function Badge({ name, tone = 'clay' }: { name: IconName; tone?: 'clay' | 'rose' | 'green' | 'sand' }) {
  return <i className={`badge ${tone}`}><Icon name={name} size={20} /></i>;
}

const FACE = 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?fit=facearea&facepad=3.2&w=240&h=240&q=80';
/** The client's adviser. Layla is made up, and the portrait is a stock photo. Initials show if it cannot load. */
export function AdviserPhoto({ size = 56 }: { size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <span className="face" style={{ width: size, height: size, fontSize: size * 0.36 }} role="img" aria-label="Layla Haddad">LH<img src={FACE} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} /></span>;
}
