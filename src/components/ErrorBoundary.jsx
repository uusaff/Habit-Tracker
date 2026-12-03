import React from 'react';
import { AlertTriangle, RefreshCcw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({
      error: error,
      errorInfo: errorInfo
    });
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    // Attempt to reset any corrupted state if possible, or just reload
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-stone-50 dark:bg-stone-900 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white dark:bg-stone-800 rounded-3xl shadow-2xl overflow-hidden border border-stone-200 dark:border-stone-700 p-8 text-center">
            <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <AlertTriangle className="w-8 h-8 text-red-500" />
            </div>
            
            <h1 className="text-2xl font-black text-stone-800 dark:text-white mb-2">
              Something went wrong.
            </h1>
            <p className="text-stone-500 dark:text-stone-400 text-sm mb-8">
              We encountered an unexpected error. Please refresh the page to try again.
            </p>

            <button
              onClick={this.handleReset}
              className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold py-3.5 px-6 rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95 shadow-lg shadow-orange-500/25"
            >
              <RefreshCcw className="w-5 h-5" />
              Reload Application
            </button>
            
            {process.env.NODE_ENV === 'development' && this.state.error && (
              <div className="mt-8 text-left bg-stone-100 dark:bg-stone-900 p-4 rounded-xl overflow-auto text-xs font-mono text-red-500 max-h-48">
                <p className="font-bold">{this.state.error.toString()}</p>
                <p className="mt-2 text-stone-500 whitespace-pre-wrap">{this.state.errorInfo?.componentStack}</p>
              </div>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
