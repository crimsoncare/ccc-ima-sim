import { createRootRoute, createRoute, lazyRouteComponent } from '@tanstack/react-router';
import { RootLayout } from './routes/__root';
import { DashboardPage } from './routes/index';

const rootRoute = createRootRoute({ component: RootLayout });

// The dashboard is the landing page; the other views load on demand.
export const routeTree = rootRoute.addChildren([
  createRoute({ getParentRoute: () => rootRoute, path: '/', component: DashboardPage }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: '/analysis',
    component: lazyRouteComponent(() => import('./routes/analysis'), 'AnalysisPage'),
  }),
  createRoute({
    getParentRoute: () => rootRoute,
    path: '/simulation',
    component: lazyRouteComponent(() => import('./routes/simulation'), 'SimulationPage'),
  }),
]);
