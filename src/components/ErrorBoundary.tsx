import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'अ‍ॅपमध्ये तांत्रिक त्रुटी आली.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8F7F4] p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E6E2DA] bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="mt-3 font-display text-lg font-bold text-[#1C1917]">
              काहीतरी त्रुटी आली आहे
            </h2>
            <p className="mt-1.5 break-words text-xs text-[#57534E]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#D95D1E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B8470E]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>अ‍ॅप पुन्हा सुरू करा</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
