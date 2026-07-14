import { Link } from 'react-router-dom'
import { BarChart3, List, Filter, PlusCircle, Briefcase, FolderCheck, History, CalendarDays, BookOpen, ShieldAlert, GraduationCap, Settings } from 'lucide-react'

const links = [
  { to: '/', label: '首页', icon: BarChart3 },
  { to: '/etfs', label: '标的', icon: List },
  { to: '/screener', label: '筛选', icon: Filter },
  { to: '/plans/new', label: '新建计划', icon: PlusCircle },
  { to: '/held-plans', label: '已持有', icon: FolderCheck },
  { to: '/positions', label: '录入成交', icon: Briefcase },
  { to: '/backtest', label: '回测', icon: History },
  { to: '/daily', label: '每日执行', icon: CalendarDays },
  { to: '/reflection', label: '复盘纪律', icon: BookOpen },
  { to: '/emergency', label: '应急预案', icon: ShieldAlert },
  { to: '/glossary', label: '名词解释', icon: GraduationCap },
  { to: '/settings', label: '设置', icon: Settings },
]

export default function Nav() {
  return (
    <nav className="border-b bg-card">
      <div className="container mx-auto flex items-center gap-2 overflow-x-auto py-2">
        {links.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <Icon className="h-4 w-4" />
            {label}
          </Link>
        ))}
      </div>
    </nav>
  )
}
