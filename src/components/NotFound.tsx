import { Link } from 'react-router-dom'

export function NotFound() {
  return (
    <section className="not-found" role="alert">
      <p className="eyebrow">404</p>
      <h1>Page not found</h1>
      <p>This link may have changed or expired.</p>
      <Link className="button button--primary" to="/">Back to dashboard</Link>
    </section>
  )
}
