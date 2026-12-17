import React, { Suspense, lazy, useState, useEffect, useCallback } from 'react';
import { CurrencyProvider } from './lib/currency';
import { AccessProvider, useAccess } from './lib/access';
import { BrandProvider, useBranding } from './lib/branding';
import { LoginScreen } from './components/LoginScreen';
import { ForcePasswordChange } from './components/ForcePasswordChange';
import { AccessRestricted } from './components/AccessRestricted';
import { Toaster } from './components/ui/sonner';
import { DashboardLayout } from './components/DashboardLayout';

const AccessControl = lazy(() =>
  import('./components/AccessControl').then((m) => ({ default: m.AccessControl })),
);
const AuditLogs = lazy(() =>
  import('./components/AuditNotifications').then((m) => ({ default: m.AuditLogs })),
);
const NotificationsPage = lazy(() =>
  import('./components/AuditNotifications').then((m) => ({ default: m.NotificationsPage })),
);
const LoginActivityPage = lazy(() =>
  import('./components/LoginActivity').then((m) => ({ default: m.LoginActivityPage })),
);
const EmployeeDashboard = lazy(() =>
  import('./components/RoleDashboards').then((m) => ({ default: m.EmployeeDashboard })),
);
const HRDashboard = lazy(() =>
  import('./components/RoleDashboards').then((m) => ({ default: m.HRDashboard })),
);
const ManagerDashboard = lazy(() =>
  import('./components/RoleDashboards').then((m) => ({ default: m.ManagerDashboard })),
);
const DashboardOverview = lazy(() =>
  import('./components/DashboardOverview').then((m) => ({ default: m.DashboardOverview })),
);
const EmployeeManagement = lazy(() =>
  import('./components/EmployeeManagement').then((m) => ({ default: m.EmployeeManagement })),
);
const AttendanceLeave = lazy(() =>
  import('./components/AttendanceLeave').then((m) => ({ default: m.AttendanceLeave })),
);
const PayrollManagement = lazy(() =>
  import('./feature-pages').then((m) => ({ default: m.PayrollManagement })),
);
const RecruitmentManagement = lazy(() =>
  import('./feature-pages').then((m) => ({ default: m.RecruitmentManagement })),
);
const PerformanceManagement = lazy(() =>
  import('./feature-pages').then((m) => ({ default: m.PerformanceManagement })),
);
const EmployeeEngagement = lazy(() =>
  import('./feature-pages').then((m) => ({ default: m.EmployeeEngagement })),
);
const SettingsPage = lazy(() => import('./feature-pages').then((m) => ({ default: m.SettingsPage })));

function TabFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground" role="status">
      Loading…
    </div>
  );
}

const THEME_PREF_KEY = 'hrflow.themePref';
const validTabs = [
  'dashboard',
  'employees',
  'attendance',
  'payroll',
  'recruitment',
  'performance',
  'engagement',
  'notifications',
  'access',
  'audit',
  'login-activity',
  'settings',
];

const tabFromHash = () => {
  const h = window.location.hash.replace('#/', '').replace('#', '');
  if (h === 'ai-assistant') return 'dashboard';
  return validTabs.includes(h) ? h : 'dashboard';
};

function resolveDark(mode: 'system' | 'light' | 'dark', userOverride: boolean | null): boolean {
  if (userOverride != null) return userOverride;
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function Workspace() {
  const { user, can, role } = useAccess();
  const { theme } = useBranding();
  const [activeTab, setTab] = useState(tabFromHash);
  const [userDarkOverride, setUserDarkOverride] = useState<boolean | null>(() => {
    try {
      const v = localStorage.getItem(THEME_PREF_KEY);
      if (v === 'dark') return true;
      if (v === 'light') return false;
    } catch {
      /* ignore */
    }
    return null;
  });
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    const on = () => setTab(tabFromHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const setActiveTab = (t: string) => {
    window.location.hash = `#/${t}`;
    setTab(t);
  };

  const applyTheme = useCallback(() => {
    const mode = (theme.mode as 'system' | 'light' | 'dark') || 'system';
    const dark = resolveDark(mode, userDarkOverride);
    setIsDarkMode(dark);
    document.documentElement.classList.toggle('dark', dark);
  }, [theme.mode, userDarkOverride]);

  useEffect(() => {
    applyTheme();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [applyTheme]);

  const toggleDarkMode = () => {
    const next = !isDarkMode;
    setUserDarkOverride(next);
    try {
      localStorage.setItem(THEME_PREF_KEY, next ? 'dark' : 'light');
    } catch {
      /* ignore */
    }
  };

  if (!user) return <LoginScreen />;

  const renderContent = () => {
    if (!can(activeTab, 'read')) return <AccessRestricted module={activeTab} onBack={() => setActiveTab('dashboard')} />;
    switch (activeTab) {
      case 'employees':
        return <EmployeeManagement />;
      case 'attendance':
        return <AttendanceLeave />;
      case 'payroll':
        return <PayrollManagement />;
      case 'recruitment':
        return <RecruitmentManagement />;
      case 'performance':
        return <PerformanceManagement />;
      case 'engagement':
        return <EmployeeEngagement />;
      case 'notifications':
        return <NotificationsPage />;
      case 'access':
        return <AccessControl />;
      case 'audit':
        return <AuditLogs />;
      case 'login-activity':
        return <LoginActivityPage />;
      case 'settings':
        return <SettingsPage onNavigate={setActiveTab} />;
      default:
        return role === 'admin' ? (
          <DashboardOverview go={setActiveTab} />
        ) : role === 'hr' ? (
          <HRDashboard go={setActiveTab} />
        ) : role === 'manager' ? (
          <ManagerDashboard go={setActiveTab} />
        ) : (
          <EmployeeDashboard go={setActiveTab} />
        );
    }
  };

  return (
    <DashboardLayout
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      isDarkMode={isDarkMode}
      toggleDarkMode={toggleDarkMode}
    >
      <ForcePasswordChange />
      <Suspense fallback={<TabFallback />}>{renderContent()}</Suspense>
    </DashboardLayout>
  );
}

export default function App() {
  return (
    <BrandProvider>
      <AccessProvider>
        <CurrencyProvider>
          <Workspace />
          <Toaster />
        </CurrencyProvider>
      </AccessProvider>
    </BrandProvider>
  );
}
