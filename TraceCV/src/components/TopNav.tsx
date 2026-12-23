import { useEffect, useState } from 'react';
import {
  Activity,
  BookOpenCheck,
  FilePlus2,
  History,
  Menu,
  RefreshCw,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { AppView } from '../types/screening';
import { TraceCVLogo } from './TraceCVLogo';

export type ConnectionStateSummary =
  | { state: 'checking' }
  | { state: 'ready'; model: string }
  | { state: 'model_missing'; model: string }
  | { state: 'ollama_down'; model: string }
  | { state: 'backend_down' };

interface TopNavProps {
  activeView: AppView;
  historyCount: number;
  connection: ConnectionStateSummary;
  onNavigate: (view: AppView) => void;
  onOpenStatus: () => void;
  onRefreshStatus: () => void;
}

interface NavItem {
  id: AppView;
  label: string;
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'screen', label: 'New Screening', icon: FilePlus2 },
  { id: 'history', label: 'Screening History', icon: History },
  { id: 'methodology', label: 'Methodology', icon: BookOpenCheck },
  { id: 'status', label: 'System Status', icon: Activity },
];

export function TopNav({
  activeView,
  historyCount,
  connection,
  onNavigate,
  onOpenStatus,
  onRefreshStatus,
}: TopNavProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const effectiveActive: AppView = activeView === 'report' ? 'screen' : activeView;

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [activeView]);

  const connectionInfo = (() => {
    switch (connection.state) {
      case 'checking':
        return { text: 'Checking…', tone: 'text-[#64748B]' };
      case 'ready':
        return { text: `Connected · ${connection.model}`, tone: 'text-[#15803D]' };
      case 'model_missing':
        return { text: `Model missing (${connection.model})`, tone: 'text-[#B45309]' };
      case 'ollama_down':
        return { text: 'Ollama disconnected', tone: 'text-[#B45309]' };
      case 'backend_down':
      default:
        return { text: 'Backend disconnected', tone: 'text-[#B91C1C]' };
    }
  })();

  const handleSelect = (view: AppView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm no-print">
      <div className="mx-auto flex h-16 max-w-[1440px] flex-nowrap items-center justify-between gap-4 px-5 sm:px-8">
        {/* Left: TraceCV logo, brand name, and subtitle */}
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => handleSelect('screen')}
            aria-label="Go to TraceCV New Screening"
            className="shrink-0 rounded text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1E40AF]"
          >
            <TraceCVLogo />
          </button>
        </div>

        {/* Center: Single-row horizontal primary navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex md:min-w-0 md:flex-1 md:flex-nowrap md:items-center md:justify-center md:gap-1 lg:gap-2"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = effectiveActive === item.id;
            const showCount = item.id === 'history' && historyCount > 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex h-16 shrink-0 items-center gap-1.5 border-b-2 px-2.5 lg:px-3.5 text-xs lg:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'border-[#1E40AF] text-[#1E40AF]'
                    : 'border-transparent text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]'
                }`}
              >
                <Icon
                  className={`hidden h-4 w-4 shrink-0 lg:block ${
                    isActive ? 'text-[#1E40AF]' : 'text-[#64748B]'
                  }`}
                  strokeWidth={isActive ? 2 : 1.75}
                />
                <span>{item.label}</span>
                {showCount ? (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isActive ? 'text-[#1E40AF]' : 'text-[#64748B]'
                    }`}
                  >
                    ({historyCount})
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Right: Backend connection status, refresh control, and mobile toggle */}
        <div className="flex shrink-0 items-center justify-end gap-2">
          <div className="hidden sm:flex sm:flex-nowrap sm:items-center sm:gap-1.5">
            <button
              type="button"
              onClick={onOpenStatus}
              className={`text-xs font-medium hover:underline whitespace-nowrap shrink-0 cursor-pointer ${connectionInfo.tone}`}
            >
              {connectionInfo.text}
            </button>
            <button
              type="button"
              onClick={onRefreshStatus}
              aria-label="Refresh connection status"
              title="Refresh connection status"
              className="inline-flex items-center justify-center rounded-md p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  connection.state === 'checking' ? 'animate-spin' : ''
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-primary-nav"
            className="inline-flex items-center justify-center rounded-md border border-[#E2E8F0] bg-white p-2 text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A] transition-colors md:hidden cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Responsive dropdown menu (overlays content only when toggled on small screens) */}
      {mobileMenuOpen ? (
        <div
          id="mobile-primary-nav"
          className="absolute left-0 right-0 top-full border-b border-[#E2E8F0] bg-white px-5 py-3 shadow-md md:hidden"
        >
          <nav aria-label="Mobile navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = effectiveActive === item.id;
              const showCount = item.id === 'history' && historyCount > 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#EFF6FF] text-[#1E40AF]'
                      : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-[#1E40AF]' : 'text-[#64748B]'
                      }`}
                      strokeWidth={isActive ? 2 : 1.75}
                    />
                    <span>{item.label}</span>
                  </span>
                  {showCount ? (
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isActive ? 'text-[#1E40AF]' : 'text-[#64748B]'
                      }`}
                    >
                      {historyCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="mt-3 flex items-center justify-between border-t border-[#E2E8F0] pt-3 sm:hidden">
            <button
              type="button"
              onClick={() => handleSelect('status')}
              className={`text-xs font-medium hover:underline cursor-pointer ${connectionInfo.tone}`}
            >
              {connectionInfo.text}
            </button>
            <button
              type="button"
              onClick={onRefreshStatus}
              aria-label="Refresh connection status"
              className="rounded-md p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  connection.state === 'checking' ? 'animate-spin' : ''
                }`}
              />
            </button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
