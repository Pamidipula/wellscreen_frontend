import { useState } from 'react'
import { createMedicationClass, updateMedicationClass } from '../api/frappe'
import { useLang } from '../i18n/LanguageContext'

export default function MedicationClassForm({ record, onClose, onSaved }) {
  const { t } = useLang()
  const editing = Boolean(record)
  const [medicationClass, setMedicationClass] = useState(record?.medication_class || record?.name || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    const name = medicationClass.trim()
    if (!name) {
      setError(t('Class name is required'))
      return
    }
    setBusy(true)
    setError('')
    try {
      if (editing) await updateMedicationClass(record.name, { medication_class: name })
      else await createMedicationClass({ medication_class: name })
      onSaved(name)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
      >
        <h2 className="panel-title">
          {editing ? t('Edit Medication Class') : t('New Medication Class')}
        </h2>

        <label className="field">
          <span>{t('Class name *')}</span>
          <input
            value={medicationClass}
            onChange={(e) => setMedicationClass(e.target.value)}
            autoFocus
            placeholder={t('e.g. Oral')}
          />
        </label>

        {error && <p className="login-error" role="alert">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('Cancel')}
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? t('Saving…') : editing ? t('Save Changes') : t('Create Class')}
          </button>
        </div>
      </form>
    </div>
  )
}
