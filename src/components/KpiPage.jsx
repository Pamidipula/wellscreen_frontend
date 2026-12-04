import { useEffect, useState } from 'react'
import {
  AuthError,
  fetchPatients,
  fetchAppointmentsList,
  fetchVitalsList,
  fetchLabTests,
  fetchProcedures,
} from '../api/frappe'
import { computeKpis, toneFor } from '../utils/kpi'
import { ChartPanel, BarList, ColumnChart, SplitBar } from './KpiCharts'
import { useLang } from '../i18n/LanguageContext'

// Validated against the app's white card surface — categorical slots 1–3 and a
// single-hue ordinal ramp (see the palette check in this module's README notes).
const SERIES = ['#2a78d6', '#eb6834', '#1baf7a']
const ORDINAL = ['#86b6ef', '#5598e7', '#2a78d6', '#184f95']

const TONE_LABEL = { good: 'On track', warning: 'Watch', critical: 'Needs attention' }

const pctText = (v) => `${Math.round(v)}%`

function KpiTile({ label, value, sub, tone, t }) {
  return (
    <div className="kpi-tile">
      <div className="kpi-tile-label">{label}</div>
      <div className="kpi-tile-value">{value}</div>
      <div className="kpi-tile-sub">{sub}</div>
      {tone && (
        <div className={`kpi-tile-tone kpi-tone-${tone}`}>
          <span className={`viz-dot viz-dot-${tone}`} aria-hidden="true" />
          {t(TONE_LABEL[tone])}
        </div>
      )}
    </div>
  )
}

export default function KpiPage({ onAuthError }) {
  const [data, setData] = useState(null)
  const { t } = useLang()

  useEffect(() => {
    let cancelled = false
    Promise.all([
      fetchPatients(),
      fetchAppointmentsList(),
      fetchVitalsList(),
      fetchLabTests(),
      fetchProcedures(),
    ])
      .then(([patients, appointments, vitals, labs, procedures]) => {
        if (!cancelled) setData({ patients, appointments, vitals, labs, procedures })
      })
      .catch((err) => {
        if (err instanceof AuthError) onAuthError()
        else console.error(err)
      })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!data) return <p className="empty">{t('Calculating indicators…')}</p>

  const k = computeKpis(data)
  const coverage = k.patients.total ? (k.vitals.covered / k.patients.total) * 100 : 0

  return (
    <>
      <div className="kpi-row">
        <KpiTile
          t={t}
          label={t('Members registered')}
          value={k.patients.total}
          sub={`${k.patients.newThisMonth} ${t('added this month')}`}
        />
        <KpiTile
          t={t}
          label={t('Screening coverage')}
          value={pctText(coverage)}
          sub={`${k.vitals.covered} ${t('of')} ${k.patients.total} ${t('members have vitals')}`}
          tone={toneFor(100 - coverage, { warning: 30, critical: 60 })}
        />
        <KpiTile
          t={t}
          label={t('Abnormal findings')}
          value={pctText(k.vitals.abnormalRate)}
          sub={`${k.vitals.abnormal} ${t('of')} ${k.vitals.total} ${t('readings')}`}
          tone={toneFor(k.vitals.abnormalRate, { warning: 10, critical: 25 })}
        />
        <KpiTile
          t={t}
          label={t('Raised blood pressure')}
          value={pctText(k.vitals.hypertensiveRate)}
          sub={`${k.vitals.hypertensive} ${t('of')} ${k.vitals.total} ${t('readings')}`}
          tone={toneFor(k.vitals.hypertensiveRate, { warning: 10, critical: 25 })}
        />
        <KpiTile
          t={t}
          label={t('No-show rate')}
          value={pctText(k.appointments.noShowRate)}
          sub={`${k.appointments.noShow} ${t('of')} ${k.appointments.total} ${t('appointments')}`}
          tone={toneFor(k.appointments.noShowRate, { warning: 15, critical: 30 })}
        />
        <KpiTile
          t={t}
          label={t('Wellness Follow-up')}
          value={k.followUps.total}
          sub={`${k.followUps.labs} ${t('labs')} · ${k.followUps.procedures} ${t('procedures')}`}
          tone={toneFor(k.followUps.total, { warning: 3, critical: 8 })}
        />
      </div>

      <ChartPanel
        title={t('Screening volume')}
        note={t('Appointments per day, two weeks around today')}
        columns={[t('Date'), t('Appointments')]}
        rows={k.appointments.dailyVolume.map((d) => [d.date, d.value])}
      >
        <ColumnChart points={k.appointments.dailyVolume} valueLabel={t('appointments')} />
      </ChartPanel>

      <div className="kpi-grid">
        <ChartPanel
          title={t('Appointment outcomes')}
          note={`${k.appointments.total} ${t('appointments')} · ${pctText(k.appointments.attendedRate)} ${t('attended')}`}
          columns={[t('Status'), t('Appointments'), t('Share')]}
          rows={k.appointments.byStatus.map(([s, v]) => [
            t(s), v, pctText((v / k.appointments.total) * 100),
          ])}
        >
          <BarList
            items={k.appointments.byStatus.map(([status, value]) => ({
              label: t(status),
              value,
              share: (value / k.appointments.total) * 100,
              // No Show is a bad outcome, so it carries the critical status
              // token — paired with a dot so colour is never the sole signal.
              tone: status === 'No Show' ? 'critical' : undefined,
            }))}
          />
        </ChartPanel>

        <ChartPanel
          title={t('Vital sign findings')}
          note={`${k.vitals.abnormal} ${t('of')} ${k.vitals.total} ${t('readings flagged')}`}
          columns={[t('Finding'), t('Readings')]}
          rows={k.vitals.byMeasure.map((m) => [t(m.key), m.value])}
        >
          <BarList items={k.vitals.byMeasure.map((m) => ({ label: t(m.key), value: m.value }))} />
        </ChartPanel>

        <ChartPanel
          title={t('BMI distribution')}
          note={
            Number.isNaN(k.bmi.avg)
              ? t('No height and weight recorded')
              : `${t('Average')} ${k.bmi.avg.toFixed(1)} · ${pctText(k.bmi.raisedRate)} ${t('at or above 25')}`
          }
          columns={[t('Band'), t('Members')]}
          rows={k.bmi.bands.map(([b, v]) => [t(b), v])}
        >
          <BarList
            items={k.bmi.bands.map(([band, value], i) => ({
              label: t(band),
              value,
              color: ORDINAL[i],
            }))}
          />
        </ChartPanel>

        <ChartPanel
          title={t('Age distribution')}
          note={
            Number.isNaN(k.patients.avgAge)
              ? t('No dates of birth recorded')
              : `${t('Average age')} ${Math.round(k.patients.avgAge)}`
          }
          columns={[t('Age band'), t('Members')]}
          rows={k.patients.byAge.map(([b, v]) => [t(b), v])}
        >
          <BarList
            items={k.patients.byAge.map(([band, value], i) => ({
              label: t(band),
              value,
              color: ORDINAL[i],
            }))}
          />
        </ChartPanel>

        <ChartPanel
          title={t('Gender split')}
          note={`${k.patients.total} ${t('members')}`}
          columns={[t('Gender'), t('Members')]}
          rows={k.patients.bySex.map(([s, v]) => [t(s), v])}
        >
          <SplitBar
            items={k.patients.bySex.map(([sex, value], i) => ({
              label: t(sex),
              value,
              color: SERIES[i % SERIES.length],
            }))}
          />
        </ChartPanel>

        <ChartPanel
          title={t('Wellness Practitioner workload')}
          note={t('Appointments assigned')}
          columns={[t('Wellness Practitioner'), t('Appointments')]}
          rows={k.appointments.practitionerLoad.map(([p, v]) => [p, v])}
        >
          <BarList
            items={k.appointments.practitionerLoad.map(([name, value]) => ({
              label: name,
              value,
            }))}
          />
        </ChartPanel>
      </div>
    </>
  )
}
