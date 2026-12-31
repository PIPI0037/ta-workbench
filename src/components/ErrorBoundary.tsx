import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props { children: ReactNode }
interface State { hasError: boolean }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled application error', error, info)
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <main className="error-page" role="alert">
        <p className="eyebrow">Something went wrong</p>
        <h1>Unable to display the workspace</h1>
        <p>Reload the page. If the problem persists, check that your browser allows local storage for this site.</p>
        <button className="button button--primary" onClick={() => window.location.reload()}>Reload page</button>
      </main>
    )
  }
}
