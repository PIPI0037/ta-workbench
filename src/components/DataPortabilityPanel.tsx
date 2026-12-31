import { useRef, useState } from 'react'
import { createCsvFiles } from '../lib/csv'
import { downloadTextFile, exportDatabase, parseBackupText, restoreDatabase, summarizeBackup, type BackupPayload, type BackupSummary } from '../lib/backup'

type Feedback = { kind: 'success' | 'error'; message: string }

function backupFileName(prefix: string, extension: string): string {
  return `${prefix}-${new Date().toISOString().replace(/[:.]/g, '-')}.${extension}`
}

function summaryText(summary: BackupSummary): string {
  return Object.entries(summary.counts).map(([key, count]) => `${key}: ${count}`).join(' · ')
}

export function DataPortabilityPanel() {
  const fileInput = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<{ payload: BackupPayload; summary: BackupSummary } | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  async function handleExportJson() {
    try {
      const payload = await exportDatabase()
      downloadTextFile(JSON.stringify(payload, null, 2), backupFileName('ta-workbench-backup', 'json'), 'application/json;charset=utf-8')
      setFeedback({ kind: 'success', message: 'JSON backup downloaded.' })
    } catch (error) {
      setFeedback({ kind: 'error', message: error instanceof Error ? error.message : 'Could not create a JSON backup.' })
    }
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const payload = parseBackupText(await file.text())
      setPreview({ payload, summary: summarizeBackup(payload) })
      setFeedback(null)
    } catch (error) {
      setPreview(null)
      setFeedback({ kind: 'error', message: error instanceof Error ? error.message : 'Invalid backup file. Your data is unchanged.' })
    } finally {
      event.target.value = ''
    }
  }

  async function handleRestore() {
    if (!preview) return
    try {
      const current = await exportDatabase()
      downloadTextFile(JSON.stringify(current, null, 2), backupFileName('ta-workbench-before-restore', 'json'), 'application/json;charset=utf-8')
      await restoreDatabase(preview.payload)
      setPreview(null)
      setFeedback({ kind: 'success', message: `Restore complete · ${summaryText(preview.summary)}` })
    } catch (error) {
      setFeedback({ kind: 'error', message: error instanceof Error ? error.message : 'Restore failed. Your data is unchanged.' })
    }
  }

  async function handleCsv(fileName: string) {
    try {
      const payload = await exportDatabase()
      const file = createCsvFiles(payload).find((item) => item.fileName === fileName)
      if (!file) throw new Error('Unknown CSV export type.')
      downloadTextFile(file.content, file.fileName, 'text/csv;charset=utf-8')
      setFeedback({ kind: 'success', message: `${file.fileName} downloaded.` })
    } catch (error) {
      setFeedback({ kind: 'error', message: error instanceof Error ? error.message : 'Could not export the CSV file.' })
    }
  }

  return <section className="settings-section"><div className="section-heading"><div><p className="eyebrow">DATA PORTABILITY</p><h2>Backup, restore and export</h2><p>JSON backups include all your entries. The app downloads a copy of your current data before restoring a backup.</p></div></div>{feedback && <div className={`feedback feedback--${feedback.kind}`} role="status"><span>{feedback.kind === 'success' ? '✓' : '!'}</span>{feedback.message}<button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss notification">×</button></div>}<div className="portability-grid"><article className="surface-card"><strong>Full JSON backup</strong><p>Includes every table, link, status and private entry. Keep this file safe.</p><button className="button button--primary" type="button" onClick={() => void handleExportJson()}>Download JSON backup</button></article><article className="surface-card"><strong>Restore from JSON</strong><p>Select a file to check its version, structure, values, IDs and links. Your data changes only after you confirm.</p><label className="file-picker">Choose JSON file<input ref={fileInput} type="file" accept="application/json,.json" onChange={(event) => void handleFile(event)} /></label></article></div><div className="csv-export-card surface-card"><strong>Export as CSV</strong><p>Linked records include names and IDs. Sensitive resource links are hidden.</p><div className="csv-export-actions">{['ta-workbench-semesters.csv', 'ta-workbench-courses.csv', 'ta-workbench-sessions.csv', 'ta-workbench-tasks.csv', 'ta-workbench-task-updates.csv', 'ta-workbench-resources.csv'].map((fileName) => <button className="button button--small" type="button" key={fileName} onClick={() => void handleCsv(fileName)}>{fileName.replace('ta-workbench-', '').replace('.csv', '')} CSV</button>)}</div></div>{preview && <div className="modal-backdrop" role="presentation"><div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="restore-title"><div className="editor-card__heading"><div><p className="eyebrow">RESTORE PREVIEW</p><h2 id="restore-title">Replace local data with this backup?</h2></div><button type="button" className="icon-button" onClick={() => setPreview(null)} aria-label="Close restore preview">×</button></div><p className="modal-copy">Backup version {preview.summary.schema_version}, exported on {preview.summary.exported_at}. The app will download a backup of your current data before replacing it with the selected file.</p><p className="restore-summary">{summaryText(preview.summary)}</p><div className="form-actions"><button type="button" className="button" onClick={() => setPreview(null)}>Cancel</button><button type="button" className="button button--danger" onClick={() => void handleRestore()}>Restore and replace data</button></div></div></div>}</section>
}
