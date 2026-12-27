import { Component, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface RootErrorState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, RootErrorState> {
  public state: RootErrorState = { hasError: false };

  public static getDerivedStateFromError(): RootErrorState {
    return { hasError: true };
  }

  public componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Prevent uncaught React errors from blanking the page to white
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div
          className="fixed inset-0 flex flex-col items-center justify-center px-6 text-center"
          style={{ backgroundColor: '#111014', color: '#F6F2EE' }}
        >
          <p className="font-display text-3xl sm:text-4xl tracking-[0.14em] mb-4">
            DREAM GIRLS 3D
          </p>
          <p className="text-sm text-[#B8B0A8] mb-6 max-w-sm">
            The 3D scene could not initialize on this device. Tap below to reload.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[46px] px-8 py-2.5 bg-[#E2A89C] text-[#151218] text-xs font-medium tracking-[0.22em] uppercase rounded-sm"
          >
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>,
);
