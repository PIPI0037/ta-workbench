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
        <p className="eyebrow">发生错误</p>
        <h1>工作台暂时无法显示</h1>
        <p>请刷新页面重试。如果问题持续，请检查浏览器是否允许本站使用本地存储。</p>
        <button className="button button--primary" onClick={() => window.location.reload()}>刷新页面</button>
      </main>
    )
  }
}
