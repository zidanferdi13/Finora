import { SvgIcon, type SvgIconProps } from '@mui/material';

const make = (d: string) => (props: SvgIconProps) => <SvgIcon aria-hidden focusable="false" {...props}><path d={d} /></SvgIcon>;

export const HomeIcon = make('M12 3 2 12h3v8h5v-6h4v6h5v-8h3z');
export const ListIcon = make('M4 6h16v2H4zm0 5h16v2H4zm0 5h16v2H4z');
export const PieIcon = make('M11 2v10h10A10 10 0 0 0 11 2zM9 4a9 9 0 1 0 11 11h-11z');
export const MoreIcon = make('M6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z');
export const PlusIcon = make('M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z');
export const SwapIcon = make('M7 7h11l-3-3 1.4-1.4L22 8l-5.6 5.4L15 12l3-3H7zm10 10H6l3 3-1.4 1.4L2 16l5.6-5.4L9 12l-3 3h11z');
export const SavingsIcon = make('M12 2a6 6 0 0 0-6 6c0 2 1 3.7 2.5 4.8V15h7v-2.2A6 6 0 0 0 12 2zM8 17h8v2H8zm1 3h6v2H9z');
export const DebtIcon = make('M4 4h16v4H4zm0 6h16v10H4zm3 3v2h6v-2z');
export const ChartIcon = make('M4 20V10h4v10zm6 0V4h4v16zm6 0v-7h4v7z');
export const WalletIcon = make('M3 6a2 2 0 0 1 2-2h14v3H5v2h16v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm14 7a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z');
export const TagIcon = make('M3 3h8l10 10-8 8L3 11zm4 3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z');
export const LogoutIcon = make('M10 4H4v16h6v-2H6V6h4zm4 4-1.4 1.4 1.6 1.6H8v2h6.2l-1.6 1.6L14 16l4-4z');
export const FilterIcon = make('M3 5h18v2l-7 7v6l-4-2v-4L3 7z');
export const ArrowDownIcon = make('M12 4v12.2l5.6-5.6L19 12l-7 7-7-7 1.4-1.4 5.6 5.6V4z');
export const ArrowUpIcon = make('M12 20V7.8L6.4 13.4 5 12l7-7 7 7-1.4 1.4L13 7.8V20z');
export const SettingsIcon = make('M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.4-2.5 1a7.4 7.4 0 0 0-1.7-1L14.9 3h-4l-.4 3a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.4L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.4 2.5-1c.5.4 1.1.7 1.7 1l.4 3h4l.4-3c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.4zM12.9 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z');
