import {
  BarChart3,
  BookOpen,
  Calendar,
  FileText,
  Layers,
  LayoutDashboard,
  Library,
  Settings,
  Sparkles,
  Target,
  Timer,
  User,
  Users,
} from 'lucide-react';
import type { NavIconName } from '../../config/navigation';

export function NavIcon({
  name,
  className = 'h-4 w-4',
}: {
  name: NavIconName;
  className?: string;
}) {
  switch (name) {
    case 'layout-dashboard':
      return <LayoutDashboard className={className} aria-hidden="true" />;
    case 'file-text':
      return <FileText className={className} aria-hidden="true" />;
    case 'library':
      return <Library className={className} aria-hidden="true" />;
    case 'timer':
      return <Timer className={className} aria-hidden="true" />;
    case 'book-open':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'layers':
      return <Layers className={className} aria-hidden="true" />;
    case 'target':
      return <Target className={className} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'calendar':
      return <Calendar className={className} aria-hidden="true" />;
    case 'bar-chart-3':
      return <BarChart3 className={className} aria-hidden="true" />;
    case 'users':
      return <Users className={className} aria-hidden="true" />;
    case 'settings':
      return <Settings className={className} aria-hidden="true" />;
    case 'user':
      return <User className={className} aria-hidden="true" />;
  }
}
