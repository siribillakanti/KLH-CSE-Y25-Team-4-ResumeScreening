import React from 'react';
import {
  LayoutDashboard,
  FileSearch,
  ClipboardCheck,
  GitBranch,
  ShieldCheck,
  Menu,
  X,
} from 'lucide-react';

export type PageRoute =
  | 'dashboard'
  | 'screening'
  | 'evaluations'
  | 'methodology';

interface NavItem {
  id: PageRoute;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'screening', label: 'Resume Screening', icon: FileSearch },
  { id: 'evaluations', label: 'Candidate Results', icon: ClipboardCheck },
  { id: 'methodology', label: 'Methodology', icon: GitBranch },
];

interface SidebarProps {
  activeRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
  mobileOpen: boolean;
  onToggleMobile: () => void;
  backendConnected: boolean | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeRoute,
  onNavigate,
  mobileOpen,
  onToggleMobile,
  backendConnected,
}) => {
  const handleSelect = (route: PageRoute) => {
    onNavigate(route);
    if (mobileOpen) {
      onToggleMobile();
    }
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200">
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white shadow-xs">
              <ShieldCheck className="h-5 w-5 text-teal-400" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-slate-900">
                ResumeScreen
              </p>
              <p className="text-[11px] font-medium text-slate-500">
                Few-Shot + Pydantic
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleMobile}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1 px-3 py-4" aria-label="Main navigation">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-teal-300' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Academic Project & Backend Status Footer */}
      <div className="border-t border-slate-200 p-4 space-y-3">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              FastAPI Backend
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <span
                className={`h-2 w-2 rounded-full ${
                  backendConnected === true
                    ? 'bg-teal-500'
                    : backendConnected === false
                    ? 'bg-amber-500'
                    : 'bg-slate-400'
                }`}
              />
              {backendConnected === true
                ? 'Connected'
                : backendConnected === false
                ? 'Not Connected'
                : 'Standby'}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
            Review 3 academic prototype. Sample preview data is clearly labelled until FastAPI responds.
          </p>
        </div>

        <div className="px-1 text-[11px] text-slate-400">
          <p className="font-medium text-slate-600">Academic Prototype (Review 3)</p>
          <p>CS Generative AI Project</p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
            <ShieldCheck className="h-4 w-4 text-teal-400" />
          </div>
          <span className="text-sm font-semibold text-slate-900">
            ResumeScreen
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleMobile}
          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:block lg:w-64">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onToggleMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 w-72 max-w-full">{navContent}</div>
        </div>
      )}
    </>
  );
};
