import { formatDateTime } from '../lib/date'
import { resourceDisplayUrl, resourceDomain } from '../lib/resource'
import type { Course, Resource } from '../types'

const statusClass: Record<Resource['status'], string> = {
  Ready: 'badge--active',
  'Needs Update': 'badge--warning',
  Broken: 'badge--danger',
  Missing: 'badge--warning',
  Archived: 'badge--muted',
}

export function ResourceListItem({ resource, course, onEdit, readOnly = false }: { resource: Resource; course?: Course; onEdit?: () => void; readOnly?: boolean }) {
  return (
    <article className={`resource-list-item ${resource.status === 'Archived' ? 'resource-list-item--archived' : ''}`}>
      <div className="resource-list-item__main"><div className="resource-list-item__title"><h3>{resource.name}</h3><span className={`badge ${statusClass[resource.status]}`}>{resource.status}</span>{resource.is_sensitive && <span className="badge badge--sensitive">敏感</span>}</div><p>{resource.resource_type} · {course ? `${course.code} · ${course.name}` : '综合资源'}</p>{resource.notes && <small>{resource.notes}</small>}</div>
      <div className="resource-list-item__meta"><span>{resource.url ? resourceDisplayUrl(resource) : '未登记来源'}</span><span>{resource.next_review_at ? `下次复核：${formatDateTime(resource.next_review_at)}` : resource.last_review_at ? `最近复核：${formatDateTime(resource.last_review_at)}` : '尚未复核'}</span></div>
      <div className="resource-list-item__actions">{resource.url && <a className="button button--small" href={resource.url} target="_blank" rel="noopener noreferrer" aria-label={`打开资源：${resource.name}`}>打开来源</a>}{onEdit && !readOnly && <button className="button button--small" type="button" onClick={onEdit}>编辑</button>}{resource.url && <span className="resource-domain" title={resourceDomain(resource.url)}>{resource.is_sensitive ? resourceDomain(resource.url) : ''}</span>}</div>
    </article>
  )
}
