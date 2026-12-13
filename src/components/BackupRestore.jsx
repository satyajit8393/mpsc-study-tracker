import React, { useCallback, useEffect, useState } from 'react'
import {
  applyState, backupFileName, buildBackupZip, collectState, downloadBlob, downloadUrl, fetchBackup, hasAnyData,
  isPhone, listBackups, readBackup, saveBackup,
} from '../backup.js'
import { syncNow } from '../sync.js'
import { usePersistentState } from '../store.js'

const PAGE_SIZE = 15
const kb = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`)
const when = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

const summarise = (state) => {
  const n = (k) => (Array.isArray(state[k]) ? state[k].length : 0)
  const done = (k) => Object.values(state[k]?.dayDone || {}).filter(Boolean).length
  return [
    `${done('mst_progress_2027') + done('mst_progress_2028') + done('mst_progress_groupc') + done('mst_progress_itprep')} study days done`,
    `${n('mst_notebook') + n('mst_notebook_groupc') + n('mst_notebook_itprep')} notebook entries`,
    `${n('mst_practice_attempts') + n('mst_mains_mcq_attempts')} exam attempts`,
    `${Object.keys(state.mst_topic_stats || {}).length} tracked topics`,
  ].join(' · ')
}

const msgStyle = (bad) => ({
  padding: '10px 12px', borderRadius: 8, marginBottom: 14, fontSize: 14,
  background: bad ? '#fdecee' : '#eaf6ee', border: `1px solid ${bad ? '#f3b6bf' : '#b9e0c4'}`, color: '#222',
})
const infoStyle = { padding: '10px 12px', borderRadius: 8, background: '#eef4fb', border: '1px solid #cfe0f3', fontSize: 14, marginBottom: 18 }
const warnStyle = { ...infoStyle, background: '#fff6e5', border: '1px solid #f3d699' }

export default function BackupRestore() {
  const [list, setList] = useState(null)
  const [page, setPage] = useState(1)
  const [serverDown, setServerDown] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const [restore, setRestore] = useState(null)
  const phone = isPhone()
  const [lastSynced, setLastSynced] = usePersistentState('mst_last_synced', null)
  const [syncBusy, setSyncBusy] = useState(false)
  const [syncMsg, setSyncMsg] = useState(null)

  const syncNowClick = async () => {
    setSyncBusy(true)
    setSyncMsg(null)
    const ok = await syncNow()
    setSyncBusy(false)
    if (ok) {
      setLastSynced(new Date().toISOString())
      setSyncMsg({ text: 'Synced with the PC -- chapter-read ticks and notebook entries are now merged across devices.' })
    } else {
      setSyncMsg({ text: "Couldn't reach the PC. Make sure it's on and this device is on the same Wi-Fi.", bad: true })
    }
  }

  const load = useCallback(() => {
    listBackups(page, PAGE_SIZE)
      .then((l) => { setList(l); setServerDown(false) })
      .catch(() => setServerDown(true))
  }, [page])
  useEffect(load, [load])

  const backupNow = async () => {
    setBusy(true)
    setMsg(null)
    try {
      if (serverDown) {
        downloadBlob(await buildBackupZip(), backupFileName())
        setMsg({ text: 'Backup downloaded.' })
      } else {
        const r = await saveBackup('manual')
        setMsg({ text: `Backup saved on the PC: ${r.name}` })
        setPage(1)
        load()
      }
    } catch (e) {
      setMsg({ text: e.message, bad: true })
    } finally {
      setBusy(false)
    }
  }

  const pages = list ? Math.max(1, Math.ceil(list.total / PAGE_SIZE)) : 1

  return (
    <div>
      <div className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div style={{ flex: '1 1 320px' }}>
            <h2>Backup &amp; Restore</h2>
            <p className="empty-hint" style={{ margin: 0 }}>
              A backup .zip is made automatically every day the app is open{phone ? ' and your PC is on the same Wi-Fi' : ''}. Attach these files to Gmail or copy them to Google Drive to keep a copy online.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="secondary" onClick={() => setRestore({})}>♻ Restore from backup</button>
            <button onClick={backupNow} disabled={busy}>{busy ? 'Saving…' : '💾 Backup now'}</button>
          </div>
        </div>
      </div>

      {msg && <div style={msgStyle(msg.bad)}>{msg.text}</div>}

      <div className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div style={{ flex: '1 1 320px' }}>
            <h2>Progress Sync</h2>
            <p className="empty-hint" style={{ margin: 0 }}>
              Keeps chapter-read ticks and notebook entries the same across your phone and PC. Runs automatically in the background whenever this device and the PC are on the same Wi-Fi -- use the button for an immediate sync.
            </p>
            {lastSynced && <p className="empty-hint" style={{ margin: '4px 0 0' }}>Last synced: {when(lastSynced)}</p>}
          </div>
          <button onClick={syncNowClick} disabled={syncBusy}>{syncBusy ? 'Syncing…' : '🔄 Sync now'}</button>
        </div>
        {syncMsg && <div style={{ ...msgStyle(syncMsg.bad), marginTop: 12, marginBottom: 0 }}>{syncMsg.text}</div>}
      </div>

      <div className="grid-stats">
        <div className="stat-box"><div className="num">{list ? list.total : '—'}</div><div className="label">Backups saved</div></div>
        <div className="stat-box"><div className="num" style={{ fontSize: 18 }}>{list?.last ? when(list.last.modified) : serverDown ? '—' : 'None yet'}</div><div className="label">Last backup</div></div>
        <div className="stat-box"><div className="num" style={{ fontSize: 18 }}>{phone ? 'Phone' : 'This PC'}</div><div className="label">{summarise(collectState())}</div></div>
        <div className="stat-box"><div className="num">60 days</div><div className="label">Older backups are removed automatically</div></div>
      </div>

      {serverDown ? (
        <div style={warnStyle}>
          {phone
            ? <>The PC isn't reachable. Start <b>Start-StudyTracker.bat</b> on the PC and connect the phone to the same Wi-Fi to save backups there. You can still restore from a file.</>
            : <>The backup folder is only available when the app is started with <b>Start-StudyTracker.bat</b>. You can still use <b>Backup now</b> (it downloads the .zip) and <b>Restore from backup</b> with a file.</>}
        </div>
      ) : list && (
        <div style={infoStyle}>
          📁 Backup folder on the PC (outside the app folder): <code>{list.folder}</code>{' '}
          {!phone && <button className="secondary" style={{ padding: '2px 8px', fontSize: 12 }} onClick={() => navigator.clipboard.writeText(list.folder).then(() => setMsg({ text: 'Folder path copied' }))}>Copy path</button>}
          <div style={{ fontSize: 12, color: '#555', marginTop: 4 }}>
            Each .zip has <b>data.json</b> (used for restore) and spreadsheets that open in Excel (notebooks, exam attempts, weak topics, summary).
            Phone and PC backups are kept separately (“-phone” / “-pc” in the name). Your Claude API key is never included.
          </div>
        </div>
      )}

      {!serverDown && (
        <div className="card" style={{ overflowX: 'auto' }}>
          <h2>Backups</h2>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)' }}><th style={{ padding: 6 }}>Backup file</th><th style={{ padding: 6 }}>Created</th><th style={{ padding: 6, textAlign: 'right' }}>Size</th><th /></tr>
            </thead>
            <tbody>
              {list?.items.map((b) => (
                <tr key={b.name} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: 6 }}>🗜 {b.name}{/before-restore/.test(b.name) && <span style={{ color: '#777', fontSize: 12 }}> (data just before a restore)</span>}</td>
                  <td style={{ padding: 6, color: '#666' }}>{when(b.modified)}</td>
                  <td style={{ padding: 6, textAlign: 'right' }}>{kb(b.size)}</td>
                  <td style={{ padding: 6, textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {!phone && <button className="secondary" style={{ marginRight: 8 }} onClick={() => { window.location.href = downloadUrl(b.name) }}>⬇ Download</button>}
                    <button className="secondary" onClick={() => setRestore({ backup: b })}>♻ Restore</button>
                  </td>
                </tr>
              ))}
              {list && !list.items.length && <tr><td colSpan={4} style={{ padding: 6, color: '#777' }}>No backups yet. Click “Backup now”.</td></tr>}
            </tbody>
          </table>
          {pages > 1 && (
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', alignItems: 'center', marginTop: 10 }}>
              <button className="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>‹ Newer</button>
              <span style={{ fontSize: 13, color: '#666' }}>Page {page} of {pages}</span>
              <button className="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Older ›</button>
            </div>
          )}
        </div>
      )}

      {restore && <RestoreDialog initial={restore} serverDown={serverDown} onClose={() => setRestore(null)} />}
    </div>
  )
}

function RestoreDialog({ initial, serverDown, onClose }) {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [err, setErr] = useState('')
  const [confirmText, setConfirmText] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setPreview(null)
    setErr('')
    const blob = initial.backup ? fetchBackup(initial.backup.name) : file ? Promise.resolve(file) : null
    if (!blob) return
    blob.then(readBackup).then(setPreview).catch((e) => setErr(e.message))
  }, [file, initial.backup])

  const submit = async () => {
    setBusy(true)
    try {
      // Safety copy of what is on this device now, so nothing is lost
      if (hasAnyData()) {
        if (serverDown) downloadBlob(await buildBackupZip(), backupFileName('before-restore'))
        else await saveBackup('before-restore')
      }
      applyState(preview.state)
      alert('Backup restored. Your previous data was saved as a "before-restore" backup. Reloading…')
      window.location.reload()
    } catch (e) {
      setErr(e.message)
      setBusy(false)
    }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }} onClick={onClose}>
      <div className="card" role="dialog" aria-label="Restore from backup" style={{ maxWidth: 560, width: '100%', margin: 0 }} onClick={(e) => e.stopPropagation()}>
        <h2>Restore from backup</h2>
        <div style={warnStyle}>
          Restoring <b>replaces all current progress on this device</b> with the data in the backup. Don’t worry: your current data is backed up
          automatically first (a “before-restore” backup), so nothing is lost.
        </div>
        {initial.backup ? (
          <p>Backup: <b>{initial.backup.name}</b></p>
        ) : (
          <label style={{ display: 'block', border: '2px dashed var(--border)', borderRadius: 8, padding: 16, textAlign: 'center', cursor: 'pointer', marginBottom: 12 }}>
            <input type="file" accept=".zip,.json,application/zip,application/json" style={{ display: 'none' }} onChange={(e) => setFile(e.target.files[0] || null)} />
            {file ? `🗜 ${file.name}` : 'Tap to choose a backup .zip (e.g. downloaded from Gmail). Older “Export Progress (JSON)” files work too.'}
          </label>
        )}
        {err && <div style={msgStyle(true)}>{err}</div>}
        {preview && (
          <p style={{ fontSize: 14 }}>
            This backup{preview.createdAt ? ` from ${when(preview.createdAt)}` : ''}{preview.device ? ` (${preview.device})` : ''} has: <b>{summarise(preview.state)}</b>
            <br /><span style={{ color: '#777' }}>On this device now: {summarise(collectState())}</span>
          </p>
        )}
        <label style={{ display: 'block', fontSize: 14, marginBottom: 12 }}>
          Type <b>RESTORE</b> to confirm
          <input style={{ display: 'block', width: '100%', marginTop: 4, padding: 8, boxSizing: 'border-box' }} value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
        </label>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button className="secondary" onClick={onClose}>Cancel</button>
          <button style={{ background: '#c62839' }} disabled={!preview || confirmText.trim().toUpperCase() !== 'RESTORE' || busy} onClick={submit}>{busy ? 'Restoring…' : 'Restore data'}</button>
        </div>
      </div>
    </div>
  )
}
