import { Link } from '@tanstack/react-router';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { AdCrexLogo } from '../../components/common';
import {
  ACCOUNT_NAV_ITEMS,
  CREATION_NAV_ITEMS,
  getBrandSpaceNavItems,
  navLinkClass,
} from './navConfig';

interface AppSidebarProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  libraryCount: number;
  isNavActive: (to: string) => boolean;
  onOpenLegal: (type: 'privacy' | 'terms') => void;
}

export function AppSidebar({
  collapsed,
  onToggleCollapsed,
  libraryCount,
  isNavActive,
  onOpenLegal,
}: AppSidebarProps) {
  const brandSpaceItems = getBrandSpaceNavItems(libraryCount);

  return (
    <aside
      id="app-sidebar"
      className={`hidden lg:flex shrink-0 flex-col justify-between bg-light-surface-card border-r border-light-outline-variant p-4 sticky top-0 h-screen transition-[width] duration-200 ${
        collapsed ? 'lg:w-[82px]' : 'lg:w-[258px]'
      }`}
    >
      <div
        id="app-sidebar-scroll"
        className="flex-1 min-h-0 flex flex-col gap-6 overflow-y-auto overflow-x-hidden scrollbar-hidden"
      >
        <div className="flex items-center justify-between px-2 pt-1 gap-2">
          {!collapsed && (
            <Link to="/" className="flex items-center shrink-0">
              <AdCrexLogo className="h-7 w-auto object-contain" />
            </Link>
          )}
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="w-8 h-8 rounded-full bg-light-surface-container flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface transition-colors shrink-0 mx-auto lg:mx-0"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <nav aria-label="Creation" className="flex flex-col gap-1">
          {!collapsed && (
            <span className="px-3 pb-1.5 font-body text-label-sm text-light-outline uppercase tracking-wider">
              Creation
            </span>
          )}
          {CREATION_NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const active = isNavActive(to);
            return (
              <Link
                key={to}
                to={to}
                title={collapsed ? label : undefined}
                className={`${navLinkClass(active)} ${
                  collapsed ? 'justify-center px-0 py-2.5' : ''
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                {!collapsed && <span className="truncate">{label}</span>}
              </Link>
            );
          })}
        </nav>

        <nav aria-label="Brand space" className="flex flex-col gap-1">
          {!collapsed && (
            <span className="px-3 pb-1.5 font-body text-label-sm text-light-outline uppercase tracking-wider">
              Brand Space
            </span>
          )}
          {brandSpaceItems.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={`${navLinkClass(active)} ${
                  collapsed ? 'justify-center px-0 py-2.5' : 'justify-between'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && 'count' in item && item.count > 0 && (
                  <span className="rounded-full bg-light-surface-container px-2 py-0.5 font-body text-label-sm text-light-on-surface-variant tabular-nums">
                    {item.count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <nav aria-label="Account" className="flex flex-col gap-1">
          {!collapsed && (
            <span className="px-3 pb-1.5 font-body text-label-sm text-light-outline uppercase tracking-wider">
              Account
            </span>
          )}
          {ACCOUNT_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={`${navLinkClass(active)} ${
                  collapsed ? 'justify-center px-0 py-2.5' : 'justify-between'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && 'badge' in item && item.badge && (
                  <span className="rounded-full bg-pastel-mint px-2 py-0.5 font-body text-label-sm text-success">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {!collapsed && (
        <div className="px-3 pt-4 border-t border-light-outline-variant flex items-center gap-2 text-label-sm font-body text-light-on-surface-variant">
          <button
            type="button"
            onClick={() => onOpenLegal('privacy')}
            className="hover:text-light-on-surface transition-colors"
          >
            Privacy Policy
          </button>
          <span>·</span>
          <button
            type="button"
            onClick={() => onOpenLegal('terms')}
            className="hover:text-light-on-surface transition-colors"
          >
            Terms
          </button>
        </div>
      )}
    </aside>
  );
}
