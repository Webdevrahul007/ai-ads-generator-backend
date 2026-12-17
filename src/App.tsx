import { RouterProvider } from '@tanstack/react-router';
import { AdCrexProvider } from './hooks/useAdCrexStore';
import { router } from './router';

export default function App() {
  return (
    <AdCrexProvider>
      <RouterProvider router={router} />
    </AdCrexProvider>
  );
}
