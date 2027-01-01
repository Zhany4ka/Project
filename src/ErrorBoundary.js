import React from 'react';
import './App.css';

/**
 * Catches rendering errors in the React tree and shows a recoverable fallback
 * instead of a blank page. Technical details and the component stack are only
 * rendered outside production builds, where they help local debugging but
 * would leak implementation details to users.
 */
class ErrorBoundary extends React.Component {
  state = { hasError: false, error: null, errorInfo: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });
    if (process.env.NODE_ENV !== 'production') {
      // eslint-disable-next-line no-console
      console.error('Unhandled UI error:', error, errorInfo);
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const showDetails = process.env.NODE_ENV !== 'production';

    return (
      <div className="error-boundary" role="alert">
        <div className="error-boundary-card">
          <h1>Что-то пошло не так!</h1>
          <p>
            Интерфейс столкнулся с непредвиденной ошибкой. Данные в локальном хранилище не
            затронуты — попробуйте продолжить работу или перезагрузить страницу.
          </p>
          <div className="error-boundary-actions">
            <button type="button" onClick={this.handleRetry}>Попробовать снова</button>
            <button type="button" onClick={this.handleReload}>Перезагрузить страницу</button>
          </div>
          {showDetails && (
            <details className="error-boundary-details">
              <summary>Технические детали (видны только в режиме разработки)</summary>
              <pre>{this.state.error ? String(this.state.error) : ''}</pre>
              {this.state.errorInfo && <pre>{this.state.errorInfo.componentStack}</pre>}
            </details>
          )}
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
