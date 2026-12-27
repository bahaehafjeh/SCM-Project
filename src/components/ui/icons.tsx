/**
 * Centralized Iconsax icon system for the entire application.
 *
 * DESIGN SYSTEM CONTRACT:
 * - Every UI icon in this app MUST come from Iconsax (`iconsax-react`).
 * - Defaults to `color="currentColor"` and `variant="Linear"` so icons automatically
 *   follow semantic foreground colors in both Light and Dark themes.
 * - Accepts optional `strokeWidth` purely for compatibility; Iconsax renders its own
 *   canonical 1.5px optical stroke weight.
 */
import type { ComponentType, FC } from 'react'
import {
  Add,
  Alarm,
  ArrangeHorizontal,
  ArrowDown,
  ArrowDown2,
  ArrowLeft,
  ArrowLeft2,
  ArrowRight,
  ArrowRight2,
  ArrowSwapHorizontal,
  ArrowSwapVertical,
  ArrowUp,
  Book1,
  Bookmark,
  Box,
  Box1,
  BoxRemove,
  BoxTick,
  Building4,
  Buildings2,
  Calendar1,
  CalendarTick,
  Candle2,
  Category,
  Chart,
  Chart1,
  Chart21,
  ClipboardText,
  ClipboardTick,
  Clock,
  CloseCircle,
  CloudCross,
  Copy,
  Danger,
  Data,
  Diagram,
  DirectInbox,
  Dislike,
  DocumentDownload,
  DocumentFilter,
  DocumentText,
  Import,
  Driver,
  Driver2,
  DriverRefresh,
  Edit2,
  ExportSquare,
  Eye,
  EyeSlash,
  Filter,
  Flash,
  Forbidden2,
  Global,
  GlobalRefresh,
  Gps,
  Graph,
  Grid2,
  Grid8,
  HambergerMenu,
  Hierarchy2,
  Hierarchy3,
  HierarchySquare2,
  House2,
  InfoCircle,
  LampOn,
  Layer,
  Link2,
  Location,
  LocationSlash,
  Lock,
  LogoutCurve,
  MagicStar,
  Magicpen,
  Map1,
  Maximize2,
  MessageText,
  Minus,
  Money,
  Moneys,
  Moon,
  More,
  Notification,
  NotificationBing,
  Paperclip,
  Pause,
  People,
  Play,
  Profile,
  ProfileCircle,
  RecordCircle,
  Refresh,
  Refresh2,
  RefreshLeftSquare,
  RotateLeft,
  RotateRight,
  Routing,
  Routing2,
  RowVertical,
  SearchNormal1,
  SearchStatus,
  Send2,
  Setting2,
  Setting4,
  Share,
  ShieldCross,
  ShieldTick,
  Ship,
  Shop,
  ShoppingCart,
  Sms,
  Sort,
  Speedometer,
  StatusUp,
  TaskSquare,
  TickCircle,
  TickSquare,
  Timer1,
  Trash,
  TrendDown,
  TrendUp,
  Truck,
  User,
  UserTick,
  Weight,
  DollarCircle,
  type IconProps as IconsaxIconProps,
} from 'iconsax-react'

export interface IconProps extends IconsaxIconProps {
  /** Ignored — Iconsax defines its canonical optical stroke width */
  strokeWidth?: number | string
  absoluteStrokeWidth?: boolean
}

export type AppIcon = FC<IconProps>
export type LucideIcon = AppIcon

function wrap(Base: ComponentType<IconsaxIconProps>, rotateDeg = 0): AppIcon {
  const Wrapped: AppIcon = ({
    color = 'currentColor',
    variant = 'Linear',
    size = 20,
    style,
    strokeWidth: _sw,
    absoluteStrokeWidth: _asw,
    ...rest
  }) => (
    <Base
      color={color}
      variant={variant}
      size={size}
      style={rotateDeg ? { transform: `rotate(${rotateDeg}deg)`, ...style } : style}
      {...rest}
    />
  )
  Wrapped.displayName = Base.displayName || Base.name || 'IconsaxIcon'
  return Wrapped
}

/**
 * Bare checkmark matching Iconsax Linear geometry (1.5px stroke, round cap/join).
 * Note: iconsax-react's own `Check` export is a receipt icon, not a tick mark.
 */
export const Check: AppIcon = ({
  color = 'currentColor',
  size = 20,
  className,
  style,
  variant: _v,
  strokeWidth: _sw,
  absoluteStrokeWidth: _asw,
  ...rest
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    style={style}
    {...rest}
  >
    <path
      d="m5 12.5 4.5 4.5L19 7"
      stroke={color}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

// Canonical Iconsax exports (also usable directly by name in new code)
export { MagicStar }

// Semantic Iconsax bindings for the entire application
export const AlarmClock = wrap(Alarm)
export const AlertTriangle = wrap(Danger)
export const Anchor = wrap(Ship)
export const ArrowDownIcon = wrap(ArrowDown)
export { ArrowDownIcon as ArrowDown }
/** Bare diagonal down-left arrow matching Iconsax Linear geometry (1.5px stroke) */
export const ArrowDownLeft: AppIcon = ({
  color = 'currentColor',
  size = 20,
  className,
  style,
  variant: _v,
  strokeWidth: _sw,
  absoluteStrokeWidth: _asw,
  ...rest
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    style={style}
    {...rest}
  >
    <path
      d="M17 7 7 17M15 17H7V9"
      stroke={color}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
export const ArrowLeftIcon = wrap(ArrowLeft)
export { ArrowLeftIcon as ArrowLeft }
export const ArrowLeftRight = wrap(ArrowSwapHorizontal)
export const ArrowRightIcon = wrap(ArrowRight)
export { ArrowRightIcon as ArrowRight }
export const ArrowRightLeft = wrap(ArrowSwapHorizontal)
export const ArrowUpIcon = wrap(ArrowUp)
export { ArrowUpIcon as ArrowUp }
export const ArrowUpDown = wrap(ArrowSwapVertical)
/** Bare diagonal up-left arrow matching Iconsax Linear geometry (1.5px stroke, no box) */
export const ArrowUpLeft: AppIcon = ({
  color = 'currentColor',
  size = 20,
  className,
  style,
  variant: _v,
  strokeWidth: _sw,
  absoluteStrokeWidth: _asw,
  ...rest
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    style={style}
    {...rest}
  >
    <path
      d="M17 17 7 7M7 15V7h8"
      stroke={color}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
/** Bare diagonal up-right arrow matching Iconsax Linear geometry (1.5px stroke, no box) */
export const ArrowUpRight: AppIcon = ({
  color = 'currentColor',
  size = 20,
  className,
  style,
  variant: _v,
  strokeWidth: _sw,
  absoluteStrokeWidth: _asw,
  ...rest
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    style={style}
    {...rest}
  >
    <path
      d="M7 17 17 7M9 7h8v8"
      stroke={color}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
export const Banknote = wrap(Money)
/** Bare borderless 3-bar chart icon matching Iconsax Linear geometry */
export const BarChart2: AppIcon = ({
  color = 'currentColor',
  size = 20,
  className,
  style,
  variant: _v,
  strokeWidth: _sw,
  absoluteStrokeWidth: _asw,
  ...rest
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    style={style}
    {...rest}
  >
    <path
      d="M5 20V13M12 20V4M19 20V9"
      stroke={color}
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
export const BarChart3 = wrap(Chart21)
export const Bell = wrap(Notification)
export const BookmarkIcon = wrap(Bookmark)
export { BookmarkIcon as Bookmark }
export const BookOpen = wrap(Book1)
export const Boxes = wrap(Box)
export const Building2 = wrap(Buildings2)
export const Calendar = wrap(Calendar1)
export const CalendarClock = wrap(CalendarTick)
export const ChartColumn = wrap(Chart)
export const ChartLine = wrap(Diagram)
export const ChartNoAxesCombined = wrap(StatusUp)
export const CheckCheck = wrap(TickSquare)
export const CheckCircle2 = wrap(TickCircle)
export const ChevronDown = wrap(ArrowDown2)
export const ChevronLeft = wrap(ArrowLeft2)
export const ChevronRight = wrap(ArrowRight2)
/** Bare double-chevron right arrow matching Iconsax Linear geometry (1.5px stroke, avoids ArrowRight3 play triangle) */
export const ChevronsRight: AppIcon = ({
  color = 'currentColor',
  size = 20,
  className,
  style,
  variant: _v,
  strokeWidth: _sw,
  absoluteStrokeWidth: _asw,
  ...rest
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    style={style}
    {...rest}
  >
    <path
      d="m6.5 6.5 5.5 5.5-5.5 5.5M12.5 6.5l5.5 5.5-5.5 5.5"
      stroke={color}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
export const CircleAlert = wrap(InfoCircle)
export const CircleCheck = wrap(TickCircle)
export const CircleDollarSign = wrap(DollarCircle)
export const CircleDot = wrap(RecordCircle)
/** Clean bare question mark (no speech bubble or outer frame) */
export const CircleHelp: AppIcon = ({
  color = 'currentColor',
  size = 20,
  className,
  style,
  variant: _v,
  strokeWidth: _sw,
  absoluteStrokeWidth: _asw,
  ...rest
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    style={style}
    {...rest}
  >
    <path
      d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 2.75-3 4.5M12 18.25h.01"
      stroke={color}
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
export const CircleUserRound = wrap(ProfileCircle)
export const CircleX = wrap(CloseCircle)
export const ClipboardCheck = wrap(ClipboardTick)
export const ClipboardList = wrap(ClipboardText)
export const ClockIcon = wrap(Clock)
export { ClockIcon as Clock }
export const CloudOff = wrap(CloudCross)
export const Coins = wrap(Moneys)
export const CopyIcon = wrap(Copy)
export { CopyIcon as Copy }
export const Database = wrap(Driver)
export const DatabaseZap = wrap(DriverRefresh)
/** Minimal circular arc spinner matching Iconsax Linear stroke weight */
export const Loader2: AppIcon = ({
  color = 'currentColor',
  size = 20,
  className,
  style,
  variant: _v,
  strokeWidth: _sw,
  absoluteStrokeWidth: _asw,
  ...rest
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    style={style}
    {...rest}
  >
    <path
      d="M12 3a9 9 0 1 0 9 9"
      stroke={color}
      strokeWidth="1.75"
      strokeLinecap="round"
    />
  </svg>
)
/** Bare dollar sign matching Iconsax Linear geometry (1.5px stroke, no box/circle) */
export const DollarSign: AppIcon = ({
  color = 'currentColor',
  size = 20,
  className,
  style,
  variant: _v,
  strokeWidth: _sw,
  absoluteStrokeWidth: _asw,
  ...rest
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    style={style}
    {...rest}
  >
    <path
      d="M12 2.75v18.5M16.25 7.5c0-1.93-1.9-3.25-4.25-3.25S7.75 5.57 7.75 7.5s1.62 3.1 4.25 3.6c2.63.5 4.25 1.67 4.25 3.6s-1.9 3.25-4.25 3.25-4.25-1.32-4.25-3.25"
      stroke={color}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
export const Download = wrap(Import)
export const DocumentDownloadIcon = wrap(DocumentDownload)
export const ExternalLink = wrap(ExportSquare)
export const EyeIcon = wrap(Eye)
export { EyeIcon as Eye }
export const EyeOff = wrap(EyeSlash)
export const Factory = wrap(Building4)
export const FileCheck2 = wrap(ClipboardTick)
export const FileSearch = wrap(DocumentFilter)
export const FileText = wrap(DocumentText)
export const FilterIcon = wrap(Filter)
export { FilterIcon as Filter }
export const Funnel = wrap(Filter)
export const Gauge = wrap(Speedometer)
export const GitCompareArrows = wrap(ArrangeHorizontal)
export const GitFork = wrap(Hierarchy2)
export const Globe = wrap(Global)
export const Globe2 = wrap(Global)
export const History = wrap(RefreshLeftSquare)
export const Hourglass = wrap(Timer1)
export const Inbox = wrap(DirectInbox)
export const Info = wrap(InfoCircle)
export const Layers = wrap(Layer)
export const LayoutDashboard = wrap(Category)
export const Lightbulb = wrap(LampOn)
export const LineChart = wrap(Diagram)
export const Link = wrap(Link2)
export const List = wrap(RowVertical)
export const ListChecks = wrap(TaskSquare)
export const ListFilter = wrap(Sort)
export const LocateFixed = wrap(Gps)
export const LockIcon = wrap(Lock)
export { LockIcon as Lock }
export const LogOut = wrap(LogoutCurve)
export const Mail = wrap(Sms)
export const Map = wrap(Map1)
export const MapPin = wrap(Location)
export const MapPinOff = wrap(LocationSlash)
export const Maximize2Icon = wrap(Maximize2)
export { Maximize2Icon as Maximize2 }
export const Menu = wrap(HambergerMenu)
export const MessageSquare = wrap(MessageText)
export const MinusIcon = wrap(Minus)
export { MinusIcon as Minus }
export const MoonIcon = wrap(Moon)
export { MoonIcon as Moon }
export const MoreHorizontal = wrap(More)
/** Bare pointer-click cursor with rays matching Iconsax Linear geometry (1.5px stroke, no ring) */
export const MousePointerClick: AppIcon = ({
  color = 'currentColor',
  size = 20,
  className,
  style,
  variant: _v,
  strokeWidth: _sw,
  absoluteStrokeWidth: _asw,
  ...rest
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    style={style}
    {...rest}
  >
    <path
      d="M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074l-4.5-11Z"
      stroke={color}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M14 4.1 12 6M5.1 8l-2.9-.8M6 12l-1.9 2M7.2 2.2 8 5.1"
      stroke={color}
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
export const Network = wrap(Data)
export const OctagonAlert = wrap(Forbidden2)
export const Orbit = wrap(GlobalRefresh)
export const Package = wrap(Box1)
export const PackageCheck = wrap(BoxTick)
export const PackageMinus = wrap(BoxRemove)
export const PackageX = wrap(BoxRemove)
export const PaperclipIcon = wrap(Paperclip)
export { PaperclipIcon as Paperclip }
export const PauseIcon = wrap(Pause)
export { PauseIcon as Pause }
export const Pencil = wrap(Edit2)
export const PieChart = wrap(Graph)
export const PlayIcon = wrap(Play)
export { PlayIcon as Play }
export const Plus = wrap(Add)
export const RefreshCcw = wrap(Refresh2)
export const RefreshCw = wrap(Refresh)
export const RotateCcw = wrap(RotateLeft)
export const RotateCw = wrap(RotateRight)
export const Route = wrap(Routing2)
export const Scale = wrap(Weight)
export const Search = wrap(SearchNormal1)
export const SearchX = wrap(SearchStatus)
export const Send = wrap(Send2)
export const Server = wrap(Driver2)
export const Settings = wrap(Setting2)
export const Settings2 = wrap(Setting4)
export const Share2 = wrap(Share)
export const ShieldAlert = wrap(ShieldCross)
export const ShieldCheck = wrap(ShieldTick)
export const ShoppingCartIcon = wrap(ShoppingCart)
export { ShoppingCartIcon as ShoppingCart }
export const Siren = wrap(NotificationBing)
export const SlidersHorizontal = wrap(Candle2)
export const Sparkles = wrap(MagicStar)
export const Split = wrap(Hierarchy3)
export const Store = wrap(Shop)
export const Table = wrap(Grid2)
export const Table2 = wrap(Grid8)
export const ThumbsDown = wrap(Dislike)
export const Trash2 = wrap(Trash)
export const TrendingDown = wrap(TrendDown)
export const TrendingUp = wrap(TrendUp)
export const TruckIcon = wrap(Truck)
export { TruckIcon as Truck }
export const TriangleAlert = wrap(Danger)
export const UserIcon = wrap(User)
export { UserIcon as User }
export const UserRound = wrap(Profile)
export const UserRoundCheck = wrap(UserTick)
export const UsersRound = wrap(People)
export const Wand2 = wrap(Magicpen)
export const Warehouse = wrap(House2)
export const Waypoints = wrap(Routing)
export const Workflow = wrap(HierarchySquare2)
/** Crisp bare close cross sized to fill the 24x24 viewBox comfortably */
export const X: AppIcon = ({
  color = 'currentColor',
  size = 20,
  className,
  style,
  variant: _v,
  strokeWidth: _sw,
  absoluteStrokeWidth: _asw,
  ...rest
}) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    style={style}
    {...rest}
  >
    <path
      d="M5.5 5.5 18.5 18.5M18.5 5.5 5.5 18.5"
      stroke={color}
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
export const XCircle = wrap(CloseCircle)
export const Zap = wrap(Flash)
// Unused Chart1 import safety check kept out; re-export for new charts
export const BarChart = wrap(Chart1)
