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
      <div className="resource-list-item__main"><div className="resource-list-item__title"><h3>{resource.name}</h3><span className={`badge ${statusClass[resource.status]}`}>{resource.status}</span>{resource.is_sensitive && <span className="badge badge--sensitive">Sensitive</span>}</div><p>{resource.resource_type} · {course ? `${course.code} · ${course.name}` : 'General resource'}</p>{resource.notes && <small>{resource.notes}</small>}</div>
      <div className="resource-list-item__meta"><span>{resource.url ? resourceDisplayUrl(resource) : 'No source link'}</span><span>{resource.next_review_at ? `Next review · ${formatDateTime(resource.next_review_at)}` : resource.last_review_at ? `Last reviewed · ${formatDateTime(resource.last_review_at)}` : 'Not yet reviewed'}</span></div>
      <div className="resource-list-item__actions">{resource.url && <a className="button button--small" href={resource.url} target="_blank" rel="noopener noreferrer" aria-label={`Open resource ${resource.name}`}>Open source</a>}{onEdit && !readOnly && <button className="button button--small" type="button" onClick={onEdit}>Edit</button>}{resource.url && <span className="resource-domain" title={resourceDomain(resource.url)}>{resource.is_sensitive ? resourceDomain(resource.url) : ''}</span>}</div>
    </article>
  )
}
