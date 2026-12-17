import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from '@tanstack/react-router';
import { FullPageLoadingSkeleton } from './components/common';
import { AdCrexProvider } from './hooks/useAdCrexStore';
import { router } from './router';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AdCrexProvider>
      <Suspense fallback={<FullPageLoadingSkeleton label="Loading AdCrex Studio…" />}>
        <RouterProvider router={router} />
      </Suspense>
    </AdCrexProvider>
  </StrictMode>,
);
