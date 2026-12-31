import { EmptyState } from '../components/EmptyState'

interface PlaceholderPageProps {
  eyebrow: string
  title: string
  description: string
  nextRound: string
}

export function PlaceholderPage({ eyebrow, title, description, nextRound }: PlaceholderPageProps) {
  return (
    <section className="page-section">
      <div className="page-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="page-description">{description}</p></div></div>
      <EmptyState title="Page in progress" description={`This page is planned for ${nextRound}.`} />
    </section>
  )
}
