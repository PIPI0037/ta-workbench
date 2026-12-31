import { Link } from 'react-router-dom'

export function NotFound() {
  return (
    <section className="not-found" role="alert">
      <p className="eyebrow">404</p>
      <h1>找不到这个页面</h1>
      <p>地址可能已失效，或者这部分功能还在后续开发轮次中。</p>
      <Link className="button button--primary" to="/">返回工作台</Link>
    </section>
  )
}
