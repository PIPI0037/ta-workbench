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
      setFeedback({ kind: 'success', message: 'JSON 备份已下载。' })
    } catch (error) {
      setFeedback({ kind: 'error', message: error instanceof Error ? error.message : 'JSON 备份失败' })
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
      setFeedback({ kind: 'error', message: error instanceof Error ? error.message : '备份文件校验失败，现有数据未改变。' })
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
      setFeedback({ kind: 'success', message: `恢复完成：${summaryText(preview.summary)}` })
    } catch (error) {
      setFeedback({ kind: 'error', message: error instanceof Error ? error.message : '恢复失败，现有数据未改变。' })
    }
  }

  async function handleCsv(fileName: string) {
    try {
      const payload = await exportDatabase()
      const file = createCsvFiles(payload).find((item) => item.fileName === fileName)
      if (!file) throw new Error('找不到 CSV 导出类型')
      downloadTextFile(file.content, file.fileName, 'text/csv;charset=utf-8')
      setFeedback({ kind: 'success', message: `${file.fileName} 已下载。` })
    } catch (error) {
      setFeedback({ kind: 'error', message: error instanceof Error ? error.message : 'CSV 导出失败' })
    }
  }

  return <section className="settings-section"><div className="section-heading"><div><p className="eyebrow">DATA PORTABILITY</p><h2>备份、恢复与导出</h2><p>JSON 会包含用户录入数据；恢复前会先自动下载当前数据库备份。</p></div></div>{feedback && <div className={`feedback feedback--${feedback.kind}`} role="status"><span>{feedback.kind === 'success' ? '✓' : '!'}</span>{feedback.message}<button type="button" onClick={() => setFeedback(null)} aria-label="关闭提示">×</button></div>}<div className="portability-grid"><article className="surface-card"><strong>JSON 全量备份</strong><p>包含所有表、关系、状态和私人录入内容，可在空环境完整恢复。</p><button className="button button--primary" type="button" onClick={() => void handleExportJson()}>下载 JSON 备份</button></article><article className="surface-card"><strong>JSON 恢复</strong><p>先选择文件，系统会校验版本、结构、枚举、ID 和关系；确认后才会替换本地数据库。</p><label className="file-picker">选择 JSON 文件<input ref={fileInput} type="file" accept="application/json,.json" onChange={(event) => void handleFile(event)} /></label></article></div><div className="csv-export-card surface-card"><strong>CSV 阅读型导出</strong><p>关联字段同时输出名称和 ID；敏感 Resource 不导出完整 URL。</p><div className="csv-export-actions">{['ta-workbench-semesters.csv', 'ta-workbench-courses.csv', 'ta-workbench-sessions.csv', 'ta-workbench-tasks.csv', 'ta-workbench-task-updates.csv', 'ta-workbench-resources.csv'].map((fileName) => <button className="button button--small" type="button" key={fileName} onClick={() => void handleCsv(fileName)}>{fileName.replace('ta-workbench-', '').replace('.csv', '')} CSV</button>)}</div></div>{preview && <div className="modal-backdrop" role="presentation"><div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="restore-title"><div className="editor-card__heading"><div><p className="eyebrow">RESTORE PREVIEW</p><h2 id="restore-title">确认恢复数据库？</h2></div><button type="button" className="icon-button" onClick={() => setPreview(null)} aria-label="关闭恢复预览">×</button></div><p className="modal-copy">文件版本 {preview.summary.schema_version}，导出时间 {preview.summary.exported_at}。确认后会先下载当前数据库备份，再用文件内容替换本地数据。</p><p className="restore-summary">{summaryText(preview.summary)}</p><div className="form-actions"><button type="button" className="button" onClick={() => setPreview(null)}>取消</button><button type="button" className="button button--danger" onClick={() => void handleRestore()}>确认恢复并替换</button></div></div></div>}</section>
}
