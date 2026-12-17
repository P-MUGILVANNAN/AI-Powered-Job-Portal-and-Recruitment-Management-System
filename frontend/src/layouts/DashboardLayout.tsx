import React, { useState, useEffect } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LogOut,
  Sparkles,
} from 'lucide-react';
import { io } from 'socket.io-client';
import { useAuthStore } from '../store/authStore';
import { api } from '../services/api';
import { FloatingCareerAssistant } from '../components/FloatingCareerAssistant';

export interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
}

export interface NavGroup {
  group: string;
  items: NavItem[];
}

interface DashboardLayoutProps {
  title: string;
  navItems?: NavItem[];
  navGroups?: NavGroup[];
  notificationsPath: string;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  title,
  navItems = [],
  navGroups,
  notificationsPath,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [unreadCount, setUnreadCount] = useState(0);
  const { user, accessToken, clearAuth } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get('/notifications?limit=1')
      .then((res) => setUnreadCount(res.data.data?.unreadCount || 0))
      .catch(() => {});
  }, [location.pathname]);

  useEffect(() => {
    if (!accessToken) return;
    const baseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1').replace('/api/v1', '');
    const socket = io(baseUrl, { auth: { token: accessToken } });
    socket.on('notification:new', () => {
      setUnreadCount((c) => c + 1);
    });
    return () => {
      socket.disconnect();
    };
  }, [accessToken]);

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    clearAuth();
    navigate('/login');
  };

  const currentNavItem = (navGroups ? navGroups.flatMap((g) => g.items) : navItems).find(
    (item) => item.to === location.pathname
  );

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800">
        <Link to="/" className="flex items-center gap-2.5 text-white font-bold">
          <Sparkles className="w-5 h-5 text-accent shrink-0" />
          {!collapsed && <span className="truncate text-sm">TalentSphere AI</span>}
        </Link>
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:flex text-slate-400 hover:text-white p-1"
          aria-label="Collapse sidebar"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-2">
        {navGroups
          ? navGroups.map((grp) => {
              const isOpen = openGroups[grp.group] !== false;
              return (
                <div key={grp.group} className="space-y-0.5">
                  {!collapsed && (
                    <button
                      type="button"
                      onClick={() =>
                        setOpenGroups((prev) => ({ ...prev, [grp.group]: !isOpen }))
                      }
                      className="w-full flex items-center justify-between px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-white"
                    >
                      <span>{grp.group}</span>
                      <ChevronDown
                        className={`w-3 h-3 transition-transform ${isOpen ? '' : '-rotate-90'}`}
                      />
                    </button>
                  )}
                  {(collapsed || isOpen) &&
                    grp.items.map((item) => {
                      const active = location.pathname === item.to;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setMobileOpen(false)}
                          className={`flex items-center gap-3 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                            active
                              ? 'bg-secondary text-white'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`}
                          title={collapsed ? item.label : undefined}
                        >
                          <span className="shrink-0">{item.icon}</span>
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </Link>
                      );
                    })}
                </div>
              );
            })
          : navItems.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? 'bg-secondary text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                  title={collapsed ? item.label : undefined}
                >
                  <span className="shrink-0">{item.icon}</span>
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
      </nav>

      <div className="p-3 border-t border-slate-800">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-red-300 hover:bg-slate-800 hover:text-red-200"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-surface-bg">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-primary text-white transition-all duration-200 shrink-0 ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 bg-primary text-white flex flex-col z-10">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 text-slate-300 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        <header className="h-16 bg-white border-b border-surface-border px-4 sm:px-6 md:px-8 lg:px-10 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 text-text-primary rounded-lg hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-primary truncate">{title}</h1>
              {currentNavItem && (
                <p className="text-[11px] text-text-secondary truncate hidden sm:block">
                  {title} / <span className="text-primary font-medium">{currentNavItem.label}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate(notificationsPath)}
              className="relative p-2 text-text-secondary hover:text-primary rounded-lg hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-red-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
            <div className="flex items-center gap-2.5 pl-3 border-l border-surface-border">
              <div className="w-8 h-8 rounded-full bg-secondary text-white flex items-center justify-center text-xs font-bold">
                {user?.fullName?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-primary leading-tight">{user?.fullName}</p>
                <p className="text-[11px] text-text-secondary capitalize">
                  {user?.role?.replace('_', ' ')}
                </p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-6">
          <Outlet />
        </main>
      </div>

      {user?.role === 'job_seeker' && <FloatingCareerAssistant />}
    </div>
  );
};
