import React, { useEffect, useState } from 'react';
import { Button } from './ui/button';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from './ui/sheet';
import { Switch } from './ui/switch';
import { displayRoleLabel, useAccess } from '../lib/access';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from './ui/dropdown-menu';
import { BrandLockup } from './Brand';
import { useBranding } from '../lib/branding';
import { employeesApi } from '../lib/api';
import {
  Home,
  Users,
  Clock,
  DollarSign,
  UserPlus,
  TrendingUp,
  Settings,
  Award,
  Bell,
  Menu,
  Moon,
  Sun,
  ShieldCheck,
  ScrollText,
  History,
  LogOut,
  UserCircle,
} from 'lucide-react';
import { FloatingAIChat } from './FloatingAIChat';
import { GlobalSearchBar } from './GlobalSearchBar';

interface DashboardLayoutProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  children: React.ReactNode;
}

const menuItems = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'employees', label: 'Employees', icon: Users },
  { id: 'attendance', label: 'Attendance', icon: Clock },
  { id: 'payroll', label: 'Payroll', icon: DollarSign },
  { id: 'recruitment', label: 'Recruitment', icon: UserPlus },
  { id: 'performance', label: 'Performance', icon: TrendingUp },
  { id: 'engagement', label: 'Engagement', icon: Award },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'access', label: 'Access Control', icon: ShieldCheck },
  { id: 'audit', label: 'Audit Logs', icon: ScrollText },
  { id: 'login-activity', label: 'Login Activity', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function NavList({
  items,
  activeTab,
  onSelect,
}: {
  items: typeof menuItems;
  activeTab: string;
  onSelect: (id: string) => void;
}) {
  return (
    <nav className="flex flex-col gap-1" aria-label="Modules">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            className={[
              'group w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm motion-safe',
              'min-h-11',
              isActive
                ? 'bg-primary/10 text-primary font-medium shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--primary)_18%,transparent)]'
                : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
            ].join(' ')}
          >
            <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-primary' : 'opacity-80'}`} strokeWidth={1.75} />
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

function SidebarCopyright() {
  const { company } = useBranding();
  const legal = company.legalName || company.name || 'Automystics Technologies Pvt Ltd';
  return (
    <div className="px-4 py-3 border-t border-sidebar-border text-[10px] leading-snug text-muted-foreground">
      <p>Copyright © All rights reserved</p>
      <p className="mt-0.5 truncate" title={legal}>
        @{legal.replace(/^@/, '')}
      </p>
    </div>
  );
}

function SidebarPanel({
  visibleItems,
  activeTab,
  onSelect,
}: {
  visibleItems: typeof menuItems;
  activeTab: string;
  onSelect: (id: string) => void;
}) {
  return (
    <>
      <div className="p-5 lg:p-6 border-b border-sidebar-border shrink-0">
        <BrandLockup />
      </div>
      <div className="p-3 lg:p-4 flex-1 overflow-y-auto min-h-0">
        <NavList items={visibleItems} activeTab={activeTab} onSelect={onSelect} />
      </div>
      <SidebarCopyright />
    </>
  );
}

export function DashboardLayout({ activeTab, setActiveTab, isDarkMode, toggleDarkMode, children }: DashboardLayoutProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [profileAvatar, setProfileAvatar] = useState<string | null>(null);
  const { user, can, unread, logout } = useAccess();
  const visibleItems = menuItems.filter((m) => can(m.id, 'read'));
  const bottomItems = visibleItems
    .filter((m) => ['dashboard', 'employees', 'attendance', 'payroll', 'performance', 'settings'].includes(m.id))
    .slice(0, 5);
  const pageTitle = menuItems.find((m) => m.id === activeTab)?.label ?? 'Dashboard';
  const roleLabel = displayRoleLabel(user);

  useEffect(() => {
    let cancelled = false;
    const loadAvatar = () => {
      employeesApi
        .me()
        .then(({ employee }) => {
          if (cancelled) return;
          const url = employee.avatar ? String(employee.avatar) : null;
          setProfileAvatar(url ? `${url}${url.includes('?') ? '&' : '?'}v=${Date.now()}` : null);
        })
        .catch(() => {
          if (!cancelled) setProfileAvatar(null);
        });
    };
    loadAvatar();
    const onUpdated = () => loadAvatar();
    window.addEventListener('employee-profile-updated', onUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener('employee-profile-updated', onUpdated);
    };
  }, [user?.id]);

  const go = (id: string) => {
    setActiveTab(id);
    setIsMobileMenuOpen(false);
  };

  return (
    <div className="min-h-svh w-full flex bg-background">
      {/* Desktop glass sidebar */}
      <aside
        className="hidden md:flex w-64 lg:w-[17.5rem] shrink-0 flex-col sticky top-0 h-svh z-30 border-r border-sidebar-border glass-surface"
        aria-label="Primary"
      >
        <SidebarPanel visibleItems={visibleItems} activeTab={activeTab} onSelect={go} />
      </aside>

      <div className="flex-1 flex flex-col min-w-0 min-h-svh">
        <header className="sticky top-0 z-40 border-b border-border/80 glass-surface px-3 sm:px-5 py-3">
          <div className="flex items-center gap-2 sm:gap-3">
            <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden shrink-0" aria-label="Open menu">
                  <Menu className="w-5 h-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[min(18rem,85vw)] p-0 border-sidebar-border glass-surface flex flex-col">
                <SheetTitle className="sr-only">Navigation menu</SheetTitle>
                <SidebarPanel visibleItems={visibleItems} activeTab={activeTab} onSelect={go} />
              </SheetContent>
            </Sheet>

            <h1 className="text-base sm:text-lg lg:text-[1.25rem] font-semibold tracking-tight truncate shrink-0 max-w-[40%] sm:max-w-none">
              {pageTitle}
            </h1>

            <div className="flex-1 min-w-0 hidden sm:flex justify-center px-2">
              <GlobalSearchBar
                onNavigate={(tab, meta) => {
                  if (meta?.employeeId || meta?.department || meta?.position) {
                    sessionStorage.setItem('global-search', meta.department || meta.position || '');
                    window.dispatchEvent(
                      new CustomEvent('global-search', {
                        detail: meta.department || meta.position || '',
                      }),
                    );
                  }
                  setActiveTab(tab);
                }}
              />
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 ml-auto">
              <div className="flex items-center gap-1.5 rounded-full bg-muted/50 px-2 py-1">
                <Sun className="w-3.5 h-3.5 text-muted-foreground hidden sm:block" />
                <Switch checked={isDarkMode} onCheckedChange={toggleDarkMode} aria-label="Toggle dark mode" />
                <Moon className="w-3.5 h-3.5 text-muted-foreground hidden sm:block" />
              </div>

              <Button
                variant="ghost"
                size="icon"
                className="relative rounded-full"
                aria-label={`Notifications, ${unread} unread`}
                onClick={() => setActiveTab('notifications')}
              >
                <Bell className="w-5 h-5" strokeWidth={1.75} />
                {unread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-destructive text-[10px] leading-4 text-white text-center">
                    {unread}
                  </span>
                )}
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className="flex items-center gap-2 rounded-full focus:outline-none focus-visible:ring-2 ring-primary/40 px-1 py-0.5 hover:bg-muted/60 motion-safe"
                    aria-label="Account menu"
                  >
                    <Avatar className="ring-2 ring-border size-8 sm:size-9">
                      {profileAvatar ? <AvatarImage src={profileAvatar} alt={user?.name || 'Profile'} /> : null}
                      <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                        {user?.name?.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden lg:block text-left leading-tight pr-1">
                      <span className="block text-sm font-medium">{user?.name}</span>
                      <span className="block text-[11px] text-muted-foreground">{roleLabel}</span>
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 rounded-xl shadow-[var(--shadow-md)]">
                  <DropdownMenuLabel>
                    <div className="font-medium">{user?.name}</div>
                    <div className="text-xs font-normal text-muted-foreground">{user?.email}</div>
                    {user?.isSuperAdmin ? (
                      <div className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-primary">Super Admin</div>
                    ) : null}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      sessionStorage.setItem('settings-section', 'account');
                      go('settings');
                    }}
                  >
                    <UserCircle className="w-4 h-4 mr-2" />
                    My profile
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => void logout()}>
                    <LogOut className="w-4 h-4 mr-2" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <div className="sm:hidden mt-2">
            <GlobalSearchBar
              compact
              onNavigate={(tab, meta) => {
                if (meta?.department || meta?.position) {
                  sessionStorage.setItem('global-search', meta.department || meta.position || '');
                  window.dispatchEvent(
                    new CustomEvent('global-search', {
                      detail: meta.department || meta.position || '',
                    }),
                  );
                }
                setActiveTab(tab);
              }}
            />
          </div>
        </header>

        <main className="flex-1 w-full min-w-0 p-3 sm:p-5 lg:p-7 pb-24 md:pb-7 overflow-x-hidden">
          <div className="mx-auto w-full max-w-[1400px] animate-in fade-in duration-300">{children}</div>
        </main>

        <nav
          className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border/80 glass-surface pb-[env(safe-area-inset-bottom)]"
          aria-label="Mobile"
        >
          <ul className="flex justify-around">
            {bottomItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <li key={item.id} className="flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex flex-col items-center justify-center gap-0.5 py-2.5 min-h-14 text-[10px] sm:text-[11px] truncate motion-safe ${
                      isActive ? 'text-primary font-semibold' : 'text-muted-foreground'
                    }`}
                  >
                    <Icon className="w-5 h-5" strokeWidth={1.75} />
                    <span className="truncate max-w-full px-0.5">{item.label.split(' ')[0]}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <FloatingAIChat currentModule={activeTab} />
    </div>
  );
}
