import { useEffect } from 'react';
import { Link, Outlet } from '@tanstack/react-router';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Spinner } from '@/components/ui';
import { ensureAnalysis, MC_SESSIONS, useSimulationStore } from '@/store/simulation-store';

const NAV = [
  { to: '/', label: 'Dashboard' },
  { to: '/analysis', label: 'Analysis' },
  { to: '/simulation', label: 'Simulation' },
] as const;

export function RootLayout() {
  const status = useSimulationStore((s) => s.status);
  const error = useSimulationStore((s) => s.error);

  // Every view needs simulation data, so start it once here.
  useEffect(ensureAnalysis, []);

  return (
    <div className="flex h-screen flex-col bg-slate-50 text-slate-900">
      <nav className="flex shrink-0 items-center gap-1 overflow-x-auto whitespace-nowrap bg-slate-900 px-5 text-white">
        <div className="mr-6 py-3 text-base font-semibold tracking-tight">CCC · IMA clinic flow</div>
        {NAV.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            activeOptions={{ exact: item.to === '/' }}
            className="border-b-2 border-transparent px-3 py-3 text-sm text-slate-300 transition-colors hover:text-white"
            activeProps={{ className: 'border-b-2 !border-orange-400 px-3 py-3 text-sm font-medium !text-white' }}
          >
            {item.label}
          </Link>
        ))}
        <div className="ml-auto pl-4 text-xs text-slate-300" aria-live="polite">
          {status === 'running' && (
            <span className="flex items-center gap-2">
              <Spinner /> Simulating {MC_SESSIONS.toLocaleString()} sessions…
            </span>
          )}
          {status === 'error' && <span className="text-red-300">Simulation failed: {error}</span>}
        </div>
      </nav>
      <main className="min-h-0 flex-1 overflow-auto">
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  );
}
