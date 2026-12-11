import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { NotificationToast } from './components/layout/NotificationToast';
import { NlpAssistantDrawer } from './components/ai/NlpAssistantDrawer';
import { DashboardView } from './components/dashboard/DashboardView';
import { POSView } from './components/pos/POSView';
import { InventoryView } from './components/inventory/InventoryView';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { PurchasingView } from './components/purchasing/PurchasingView';
import { SettingsView } from './components/settings/SettingsView';
import { CashierApp } from './cashier/CashierApp';

/**
 * Routes the current `activeTab` to its view.  Every sidebar entry and every
 * `setActiveTab(...)` call site in the app uses one of these six ids, and the
 * default keeps an unknown id from blanking the main panel.
 */
const renderView = (activeTab: string) => {
  switch (activeTab) {
    case 'pos':
      return <POSView />;
    case 'inventory':
      return <InventoryView />;
    case 'analytics':
      return <AnalyticsView />;
    case 'purchasing':
      return <PurchasingView />;
    case 'settings':
      return <SettingsView />;
    case 'dashboard':
    default:
      return <DashboardView />;
  }
};

/**
 * Shell only - it reads `activeTab` from context, so it must be rendered
 * inside `AppProvider`.
 */
const AppShell: React.FC = () => {
  const { activeTab } = useApp();

  return (
    <div className="h-full flex flex-col bg-slate-950 text-slate-100">
      <Navbar />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main className="flex-1 min-w-0 overflow-y-auto p-4 lg:p-6">
          {renderView(activeTab)}
        </main>
      </div>
      <NotificationToast />
      <NlpAssistantDrawer />
    </div>
  );
};

/**
 * `/cashier` is a separate shell, not a tab: no Navbar, no Sidebar, no NLP
 * drawer.  It is resolved from the pathname before the admin shell mounts so
 * the cashier can never navigate into analytics or settings.
 */
const isCashierRoute = () =>
  typeof window !== 'undefined' && /^\/cashier\/?$/.test(window.location.pathname);

const Root: React.FC = () => (isCashierRoute() ? <CashierApp /> : <AppShell />);

export const App: React.FC = () => (
  <AppProvider>
    <Root />
  </AppProvider>
);
