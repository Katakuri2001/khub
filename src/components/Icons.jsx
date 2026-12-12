const baseProps = {
  xmlns: 'http://www.w3.org/2000/svg',
  viewBox: '0 0 24 24',
  width: 18,
  height: 18,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
};

const make = (paths, filled = false) => ({ className = '', style, ...rest }) => (
  <svg
    {...(filled ? { ...baseProps, fill: 'currentColor', stroke: 'none' } : baseProps)}
    className={className}
    style={style}
    {...rest}
  >
    {paths}
  </svg>
);

export const IconUser = make(<>
  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
  <circle cx="12" cy="7" r="4" />
</>);

export const IconHome = make(<><path d="M3 9.5 12 3l9 6.5" /><path d="M5 10v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V10" /><path d="M9 21v-6h6v6" /></>);

export const IconChevronDown = make(<path d="m6 9 6 6 6-6" />);
export const IconMenu = make(<><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" /></>);
export const IconX = make(<><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></>);
export const IconArrowLeft = make(<><line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" /></>);
export const IconPlay = make(<polygon points="5 3 19 12 5 21 5 3" />);
export const IconCalendar = make(<><rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></>);
export const IconBook = make(<><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></>);
export const IconClock = make(<><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>);
export const IconUsers = make(<><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>);
export const IconStar = make(<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />, true);
export const IconEdit = make(<><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></>);
export const IconTrash = make(<><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></>);
export const IconComment = make(<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />);
export const IconLock = make(<><rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>);
export const IconExternalLink = make(<><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" /></>);
export const IconCheck = make(<polyline points="20 6 9 17 4 12" />);
export const IconUpload = make(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></>);
export const IconHelp = make(<><circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><line x1="12" y1="17" x2="12.01" y2="17" /></>);
export const IconMinus = make(<line x1="5" y1="12" x2="19" y2="12" />);
export const IconPlus = make(<><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>);
export const IconCart = make(<><circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" /><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" /></>);
export const IconAward = make(<><circle cx="12" cy="8" r="7" /><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" /></>);
export const IconInfinity = make(<path d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8z" />);
export const IconCode = make(<><polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" /></>);
export const IconDatabase = make(<><ellipse cx="12" cy="5" rx="9" ry="3" /><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" /><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" /></>);
export const IconSmartphone = make(<><rect x="5" y="2" width="14" height="20" rx="2" ry="2" /><line x1="12" y1="18" x2="12.01" y2="18" /></>);
export const IconCloud = make(<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" />);
export const IconTool = make(<><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" /></>);
export const IconPen = make(<path d="M12 19l7-7 3 3-7 7-3-3z" />);
export const IconChevronLeft = make(<polyline points="15 18 9 12 15 6" />);
export const IconChevronRight = make(<polyline points="9 18 15 12 9 6" />);
export const IconSend = make(<><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></>);
export const IconSearch = make(<><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></>);
export const IconSun = make(<><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></>);
export const IconBarChart = make(<><line x1="12" y1="20" x2="12" y2="10" /><line x1="18" y1="20" x2="18" y2="4" /><line x1="6" y1="20" x2="6" y2="16" /></>);
export const IconGrid = make(<><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></>);
export const IconBell = make(<><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></>);

export const IconSettings = make(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></>);

export const IconMessage = make(<><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></>);

export const IconLogout = make(<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></>);
export const IconEye = make(<><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>);
export const IconLogOut = make(<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></>);
export const IconSave = make(<><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" /></>);
export const IconRefresh = make(<><polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></>);
export const IconTelegram = make(<path d="M21.7 3.3 2.9 10.1c-.8.3-.8 1.4 0 1.7l4.5 1.6 1.7 5.3c.3.8 1.3.9 1.8.2l2.5-3.2 4.7 3.5c.6.5 1.5.1 1.7-.6l2.7-14.2c.2-1-.8-1.9-1.8-1.6z" />, true);
export const IconFacebook = make(<path d="M14 9h3l-.5 4H14v9h-4v-9H7V9h3V7.5C10 5.1 11.2 3 14.8 3c1.4 0 2.2.2 2.2.2l-.3 3.5s-.8-.1-1.7-.1c-1.5 0-1.7.8-1.7 2V9z" />, true);
export const IconYoutube = make(<path d="M22.1 7.1s-.2-1.5-.8-2.1c-.8-.8-1.7-.8-2.1-.9C16 3.8 12 3.8 12 3.8s-4 0-7.2.3c-.4.1-1.3.1-2.1.9-.6.6-.8 2.1-.8 2.1S1.6 8.9 1.6 10.7v1.7c0 1.8.3 3.6.3 3.6s.2 1.5.8 2.1c.8.8 1.8.8 2.2.9 1.6.2 6.6.3 6.9.3 0 0 4 0 7.3-.3.4-.1 1.3-.1 2.1-.9.6-.6.8-2.1.8-2.1s.3-1.8.3-3.6v-1.7c0-1.8-.3-3.6-.3-3.6zM9.3 14.9V8.9l6 3-6 3z" />, true);
export const IconFilter = make(<><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" /></>);
export const IconTrendingUp = make(<><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></>);
export const IconBookOpen = make(<><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></>);
export const IconGraduationCap = make(<><path d="M13 2l4 4v1h-1v11l-7-1V7h-1V6l4-4z" /><path d="M19 13l-2 2M19 13l2 2M19 13l-1-1" /></>);
export const IconClipboard = make(<><rect x="8" y="2" width="8" height="4" rx="1" ry="1" /><path d="M8 6v12a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V6z" /><path d="M9 3h6v2H9z" /></>);
export const IconActivity = make(<><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></>);

export default {
  user: IconUser,
  chevronDown: IconChevronDown,
  menu: IconMenu,
  x: IconX,
  arrowLeft: IconArrowLeft,
  play: IconPlay,
  book: IconBook,
  calendar: IconCalendar,
  users: IconUsers,
  star: IconStar,
  edit: IconEdit,
  trash: IconTrash,
  comment: IconComment,
  lock: IconLock,
  externalLink: IconExternalLink,
  check: IconCheck,
  upload: IconUpload,
  cart: IconCart,
  award: IconAward,
  infinity: IconInfinity,
  code: IconCode,
  database: IconDatabase,
  smartphone: IconSmartphone,
  cloud: IconCloud,
  tool: IconTool,
  pen: IconPen,
  chevronLeft: IconChevronLeft,
  chevronRight: IconChevronRight,
  send: IconSend,
  search: IconSearch,
  help: IconHelp,
  minus: IconMinus,
  plus: IconPlus,
  sun: IconSun,
  barChart: IconBarChart,
  bell: IconBell,
  eye: IconEye,
  logOut: IconLogOut,
  save: IconSave,
  refresh: IconRefresh,
  telegram: IconTelegram,
  facebook: IconFacebook,
  youtube: IconYoutube,
  filter: IconFilter,
  trendingUp: IconTrendingUp,
  bookOpen: IconBookOpen,
  graduationCap: IconGraduationCap,
  clipboard: IconClipboard,
  activity: IconActivity,
};