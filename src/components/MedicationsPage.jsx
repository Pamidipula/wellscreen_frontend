import { useEffect, useState } from 'react'
import {
  AuthError,
  fetchMedicationClasses,
  fetchMedications,
  getMedication,
  deleteMedicationClass,
  deleteMedication,
} from '../api/frappe'
import { classImageSrc, medicationImageSrc, medFallback } from '../utils/medicationImages'
import MedicationClassForm from './MedicationClassForm'
import MedicationForm from './MedicationForm'
import { useLang } from '../i18n/LanguageContext'

function strengthLabel(med) {
  if (med.strength == null || med.strength === '') return ''
  return `${med.strength}${med.strength_uom ? ` ${med.strength_uom}` : ''}`
}

function ConfirmDialog({ title, message, confirmLabel, onCancel, onConfirm, busy }) {
  const { t } = useLang()
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <h2 className="panel-title">{title}</h2>
        <p className="detail-note">{message}</p>
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onCancel} disabled={busy}>
            {t('Cancel')}
          </button>
          <button type="button" className="btn-danger" onClick={onConfirm} disabled={busy}>
            {busy ? t('Saving…') : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

function MedicationDetail({ name, onClose, onEdit, onDelete }) {
  const [record, setRecord] = useState(null)
  const [error, setError] = useState('')
  const { t } = useLang()

  useEffect(() => {
    getMedication(name)
      .then(setRecord)
      .catch((err) => setError(err.message))
  }, [name])

  const src = record ? medicationImageSrc(record) : null

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card med-detail-card" onClick={(e) => e.stopPropagation()}>
        <h2 className="panel-title">{t('Medication')}</h2>
        {error && <p className="login-error">{error}</p>}
        {!record && !error ? (
          <p className="empty">{t('Loading…')}</p>
        ) : record && (
          <>
            <img
              className="med-detail-img"
              src={src}
              alt={record.generic_name || record.name}
            />
            <div className="detail-facts detail-facts-column">
              <span><strong>{t('Record')}:</strong> {record.name}</span>
              <span><strong>{t('Generic name')}:</strong> {record.generic_name || '—'}</span>
              <span><strong>{t('Medication class')}:</strong> {t(record.medication_class) || '—'}</span>
              <span><strong>{t('Strength')}:</strong> {strengthLabel(record) || '—'}</span>
              <span><strong>{t('Dosage form')}:</strong> {record.dosage_form ? t(record.dosage_form) : '—'}</span>
              {record.abbr && <span><strong>{t('Abbreviation')}:</strong> {record.abbr}</span>}
              {record.national_drug_code && (
                <span><strong>{t('National Drug Code')}:</strong> {record.national_drug_code}</span>
              )}
              {record.disabled ? (
                <span>
                  <strong>{t('Status')}:</strong>{' '}
                  <span className="status status-disabled">{t('Disabled')}</span>
                </span>
              ) : null}
            </div>
          </>
        )}
        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('Close')}
          </button>
          {record && (
            <>
              <button type="button" className="btn-danger" onClick={() => onDelete(record)}>
                {t('Remove')}
              </button>
              <button type="button" className="btn-primary" onClick={() => onEdit(record)}>
                {t('Edit')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default function MedicationsPage({
  search,
  onAuthError,
  embedded = false,
  focus = 'both',
  initialClass = '',
  onPickClass,
}) {
  const { t } = useLang()
  const [classes, setClasses] = useState(null)
  const [medications, setMedications] = useState(null)
  const [classFilter, setClassFilter] = useState(initialClass || '')
  const [classForm, setClassForm] = useState(undefined)
  const [medForm, setMedForm] = useState(undefined)
  const [selected, setSelected] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  const showClasses = focus === 'both' || focus === 'classes'
  const showMeds = focus === 'both' || focus === 'medications'

  async function load() {
    try {
      const [cls, meds] = await Promise.all([
        fetchMedicationClasses(),
        fetchMedications(),
      ])
      setClasses(cls)
      setMedications(meds)
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else console.error(err)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    setClassFilter(initialClass || '')
  }, [initialClass])

  const q = search.toLowerCase()
  const visibleClasses = classes ?? []
  const visibleMeds = (medications ?? []).filter((m) => {
    if (classFilter && m.medication_class !== classFilter) return false
    if (!q) return true
    return (
      (m.generic_name || '').toLowerCase().includes(q) ||
      (m.name || '').toLowerCase().includes(q) ||
      (m.medication_class || '').toLowerCase().includes(q) ||
      (m.abbr || '').toLowerCase().includes(q)
    )
  })

  const counts = {}
  for (const m of medications ?? []) {
    counts[m.medication_class] = (counts[m.medication_class] || 0) + 1
  }

  function askDeleteClass(c) {
    setActionError('')
    setConfirm({
      kind: 'class',
      record: c,
      title: t('Remove Medication Class'),
      message: t('Delete this medication class? Medications that still use it cannot be removed this way.'),
    })
  }

  function askDeleteMed(m) {
    setActionError('')
    setSelected(null)
    setConfirm({
      kind: 'medication',
      record: m,
      title: t('Remove Medication'),
      message: `${t('Delete')} ${m.generic_name || m.name}?`,
    })
  }

  async function confirmDelete() {
    if (!confirm) return
    setBusy(true)
    setActionError('')
    try {
      if (confirm.kind === 'class') {
        await deleteMedicationClass(confirm.record.name)
        if (classFilter === confirm.record.name) setClassFilter('')
      } else {
        await deleteMedication(confirm.record.name)
      }
      setConfirm(null)
      await load()
    } catch (err) {
      if (err instanceof AuthError) onAuthError()
      else setActionError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const body = (
    <>
      <div className={`patients-toolbar${embedded ? ' med-embedded-toolbar' : ''}`}>
        {!embedded && (
          <h2 className="panel-title patients-title">{t('Medications')}</h2>
        )}
        {showClasses && (
          <button type="button" className="btn-secondary" onClick={() => setClassForm(null)}>
            {t('+ New Class')}
          </button>
        )}
        {showMeds && (
          <button type="button" className="btn-primary" onClick={() => setMedForm(null)}>
            {t('+ New Medication')}
          </button>
        )}
      </div>

      {showClasses && (
        <>
          {!embedded && <h3 className="med-section-title">{t('Medication Classes')}</h3>}
          {classes === null ? (
            <p className="empty">{t('Loading medications…')}</p>
          ) : visibleClasses.length === 0 ? (
            <p className="empty">{t('No medication classes found')}</p>
          ) : (
            <div className="med-class-grid">
              {showMeds && (
                <button
                  type="button"
                  className={`med-class-card${classFilter === '' ? ' is-active' : ''}`}
                  onClick={() => setClassFilter('')}
                >
                  <img src={medFallback} alt="" />
                  <strong>{t('All classes')}</strong>
                  <span className="med-card-meta">
                    {medications?.length ?? 0} {t('medications')}
                  </span>
                </button>
              )}
              {visibleClasses.map((c) => {
                const label = c.medication_class || c.name
                const selectedClass = classFilter === c.name
                return (
                  <div
                    key={c.name}
                    className={`med-class-card${selectedClass ? ' is-active' : ''}`}
                  >
                    <button
                      type="button"
                      className="med-card-hit"
                      onClick={() => {
                        if (onPickClass) onPickClass(c.name)
                        else setClassFilter(selectedClass ? '' : c.name)
                      }}
                    >
                      <img src={classImageSrc(label)} alt="" />
                      <strong>{t(label)}</strong>
                      <span className="med-card-meta">
                        {counts[c.name] || 0} {t('medications')}
                      </span>
                    </button>
                    <div className="med-card-actions">
                      <button type="button" onClick={() => setClassForm(c)}>{t('Edit')}</button>
                      <button type="button" className="is-danger" onClick={() => askDeleteClass(c)}>
                        {t('Remove')}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {showMeds && showClasses && (
        <h3 className="med-section-title">{t('Medication list')}</h3>
      )}
      {showMeds && (
        medications === null ? (
          <p className="empty">{t('Loading medications…')}</p>
        ) : visibleMeds.length === 0 ? (
          <p className="empty">{t('No medications found')}</p>
        ) : (
          <div className="med-grid">
            {visibleMeds.map((m) => (
              <div key={m.name} className="med-card">
                <button
                  type="button"
                  className="med-card-hit"
                  onClick={() => setSelected(m.name)}
                >
                  <img
                    className="med-card-img"
                    src={medicationImageSrc(m)}
                    alt={m.generic_name || m.name}
                  />
                  <div className="med-card-body">
                    <div className="med-card-title">{m.generic_name || m.name}</div>
                    <div className="med-card-meta">
                      {[
                        m.medication_class ? t(m.medication_class) : null,
                        strengthLabel(m),
                        m.dosage_form ? t(m.dosage_form) : null,
                      ].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                </button>
                <div className="med-card-actions">
                  <button type="button" onClick={() => setMedForm(m)}>{t('Edit')}</button>
                  <button type="button" className="is-danger" onClick={() => askDeleteMed(m)}>
                    {t('Remove')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {selected && (
        <MedicationDetail
          name={selected}
          onClose={() => setSelected(null)}
          onEdit={(record) => {
            setSelected(null)
            setMedForm(record)
          }}
          onDelete={askDeleteMed}
        />
      )}
      {classForm !== undefined && (
        <MedicationClassForm
          record={classForm}
          onClose={() => setClassForm(undefined)}
          onSaved={(newName) => {
            if (classForm && classFilter === classForm.name && newName) {
              setClassFilter(newName)
            }
            setClassForm(undefined)
            load()
          }}
        />
      )}
      {medForm !== undefined && (
        <MedicationForm
          medication={medForm}
          defaultClass={classFilter}
          onClose={() => setMedForm(undefined)}
          onSaved={() => {
            setMedForm(undefined)
            load()
          }}
        />
      )}
      {confirm && (
        <ConfirmDialog
          title={confirm.title}
          message={actionError || confirm.message}
          confirmLabel={t('Remove')}
          busy={busy}
          onCancel={() => { setConfirm(null); setActionError('') }}
          onConfirm={confirmDelete}
        />
      )}
    </>
  )

  return embedded ? body : <section className="panel">{body}</section>
}
