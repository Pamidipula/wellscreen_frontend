import { useState } from 'react'
import { createPatient, updatePatient } from '../api/frappe'
import { useLang } from '../i18n/LanguageContext'

const BLOOD_GROUPS = ['', 'A Positive', 'A Negative', 'B Positive', 'B Negative', 'AB Positive', 'AB Negative', 'O Positive', 'O Negative']

export default function PatientForm({ patient, onClose, onSaved }) {
  const editing = Boolean(patient)
  const { t } = useLang()
  const [form, setForm] = useState({
    first_name: patient?.first_name ?? '',
    last_name: patient?.last_name ?? '',
    sex: patient?.sex ?? 'Male',
    dob: patient?.dob ?? '',
    mobile: patient?.mobile ?? '',
    email: patient?.email ?? '',
    blood_group: patient?.blood_group ?? '',
    status: patient?.status ?? 'Active',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    if (!form.first_name.trim()) {
      setError(t('First name is required'))
      return
    }
    setBusy(true)
    setError('')
    try {
      if (editing) await updatePatient(patient.name, form)
      else await createPatient(form)
      onSaved()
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
          {editing ? t('Edit Member') : t('New Member')}
        </h2>

        <div className="form-grid">
          <label className="field">
            <span>{t('First name *')}</span>
            <input value={form.first_name} onChange={set('first_name')} autoFocus />
          </label>
          <label className="field">
            <span>{t('Last name')}</span>
            <input value={form.last_name} onChange={set('last_name')} />
          </label>
          <label className="field">
            <span>{t('Gender *')}</span>
            <select value={form.sex} onChange={set('sex')}>
              {['Male', 'Female', 'Other'].map((s) => (
                <option key={s} value={s}>{t(s)}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('Date of birth')}</span>
            <input type="date" value={form.dob} onChange={set('dob')} />
          </label>
          <label className="field">
            <span>{t('Mobile')}</span>
            <input value={form.mobile} onChange={set('mobile')} />
          </label>
          <label className="field">
            <span>{t('Email')}</span>
            <input type="email" value={form.email} onChange={set('email')} />
          </label>
          <label className="field">
            <span>{t('Blood group')}</span>
            <select value={form.blood_group} onChange={set('blood_group')}>
              {BLOOD_GROUPS.map((g) => (
                <option key={g} value={g}>{g || '—'}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('Status')}</span>
            <select value={form.status} onChange={set('status')}>
              {['Active', 'Disabled'].map((s) => (
                <option key={s} value={s}>{t(s)}</option>
              ))}
            </select>
          </label>
        </div>

        {error && <p className="login-error" role="alert">{error}</p>}

        <div className="modal-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            {t('Cancel')}
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? t('Saving…') : editing ? t('Save Changes') : t('Create Member')}
          </button>
        </div>
      </form>
    </div>
  )
}
