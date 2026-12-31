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
      <EmptyState title="这一轮先把基础搭好" description={`本页面将在${nextRound}实现业务能力。当前已接入统一路由、空状态和错误边界。`} />
    </section>
  )
}
