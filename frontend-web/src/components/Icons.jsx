const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', viewBox: '0 0 24 24' }
const make = (d) =>
  function Icon({ className = 'h-6 w-6', filled = false, ...props }) {
    return (
      <svg {...base} className={className} fill={filled ? 'currentColor' : 'none'} {...props}>
        {d}
      </svg>
    )
  }

export const HomeIcon = make(<path d="M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" />)
export const SearchIcon = make(<><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></>)
export const PlusIcon = make(<path d="M12 5v14M5 12h14" />)
export const ChatIcon = make(<path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" />)
export const BellIcon = make(<><path d="M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10.3 21a1.94 1.94 0 003.4 0" /></>)
export const UserIcon = make(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0116 0" /></>)
export const HeartIcon = make(<path d="M12 21s-7.5-4.6-9.5-9.3C1.2 8.6 3.2 5 6.6 5c2 0 3.4 1.1 4.4 2.5C12 6.1 13.4 5 15.4 5c3.4 0 5.4 3.6 4.1 6.7C19.5 16.4 12 21 12 21z" />)
export const CommentIcon = make(<path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" />)
export const BookmarkIcon = make(<path d="M6 3h12v18l-6-4-6 4z" />)
export const BagIcon = make(<><path d="M5 8h14l-1 13H6z" /><path d="M9 8V6a3 3 0 016 0v2" /></>)
export const ImageIcon = make(<><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="9" cy="9" r="2" /><path d="M21 15l-5-5L5 21" /></>)
export const DotsIcon = make(<><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>)
export const SendIcon = make(<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />)
export const XIcon = make(<path d="M18 6L6 18M6 6l12 12" />)
export const BackIcon = make(<path d="M15 18l-6-6 6-6" />)
export const LogoutIcon = make(<><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" /><path d="M16 17l5-5-5-5M21 12H9" /></>)
export const ChartIcon = make(<><path d="M3 3v18h18" /><path d="M7 15v3M12 10v8M17 6v12" /></>)
export const TrashIcon = make(<><path d="M3 6h18" /><path d="M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2" /><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" /><path d="M10 11v6M14 11v6" /></>)
export const SparklesIcon = make(<><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" /><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z" /><path d="M5 15l.7 1.8L7.5 17.5l-1.8.7L5 20l-.7-1.8L2.5 17.5l1.8-.7z" /></>)
