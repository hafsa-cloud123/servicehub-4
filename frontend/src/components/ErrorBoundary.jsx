import { Component } from 'react';

// Catches an unexpected error in any component, so the visitor sees a friendly message
// instead of a blank white page.
export default class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error('Unexpected error in the interface:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="container">
        <div className="empty" style={{ marginTop: 48 }}>
          <h1>Something went wrong</h1>
          <p>An unexpected error happened. Please reload the page. If the problem continues, try again later.</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.assign('/')}>Go to the home page</button>
        </div>
      </div>
    );
  }
}
