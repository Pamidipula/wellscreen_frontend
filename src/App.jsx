import { useEffect, useState } from 'react'
import Header from './components/Header'
import StatCard from './components/StatCard'
import VitalAlertsPanel from './components/VitalAlertsPanel'
import AppointmentsPanel from './components/AppointmentsPanel'
import LabPanel from './components/LabPanel'
import LoginPage from './components/LoginPage'
import PatientsPage from './components/PatientsPage'
import VitalsPage from './components/VitalsPage'
import InpatientPage from './components/InpatientPage'
import MastersPage from './components/MastersPage'
import ProceduresPage from './components/ProceduresPage'
import ObservationsPage from './components/ObservationsPage'
import NursingPage from './components/NursingPage'
import RequestsPage from './components/RequestsPage'
import BillingPage from './components/BillingPage'
import ReportsPage from './components/ReportsPage'
import DoctorPage from './components/DoctorPage'
import PatientDashboard from './components/PatientDashboard'
import LabsPage from './components/LabsPage'
import AppointmentsPage from './components/AppointmentsPage'
import KpiPage from './components/KpiPage'
import {
  HAS_SERVER,
  AuthError,
  getSessionUser,
  logout,
  fetchStats,
  fetchAppointments,
  fetchVitalAlerts,
  fetchLabTests,
  fetchLinkedPractitioners,
  fetchSessionPassport,
} from './api/frappe'
import {
  PatientsIcon,
  CalendarIcon,
  StethoscopeIcon,
  HeartPulseIcon,
  FlaskIcon,
  BedIcon,
} from './components/Icons'
import { useLang } from './i18n/LanguageContext'

export default function App() {
  const { t } = useLang()
  // In demo mode (no server configured) there is nothing to log in to.
  const [user, setUser] = useState(HAS_SERVER ? null : 'Demo')
  const [checking, setChecking] = useState(HAS_SERVER)
  const [stats, setStats] = useState(null)
  const [appointments, setAppointments] = useState([])
  const [vitals, setVitals] = useState([])
  const [labs, setLabs] = useState([])
  const [search, setSearch] = useState('')
  const [view, setView] = useState('dashboard')
  const [audience, setAudience] = useState('staff')
  const [navOpen, setNavOpen] = useState(false)

  // Resume an existing Frappe session (cookie or API token) on load.
  useEffect(() => {
    if (!HAS_SERVER) return
    getSessionUser().then((u) => {
      setUser(u)
      setChecking(false)
    })
  }, [])

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth > 860) setNavOpen(false)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    if (!user || !HAS_SERVER) return
    let cancelled = false
    // The Doctor Dashboard collection signs in as Administrator and reads
    // Ananya Citycare's queue. A linked physician opens the same workspace.
    if (user === 'Administrator') {
      setView((current) => (current === 'dashboard' ? 'doctor' : current))
    }
    fetchSessionPassport()
      .then((passport) => {
        if (cancelled || !passport?.patient?.name) return
        setAudience('patient')
        setView('patient')
      })
      .catch((err) => {
        if (!cancelled && err instanceof AuthError) setUser(null)
      })
    fetchLinkedPractitioners()
      .then((mine) => {
        if (cancelled || !mine.length) return
        setView((current) => (current === 'dashboard' ? 'doctor' : current))
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [user])

  useEffect(() => {
    if (!user) return
    const onError = (err) => {
      if (err instanceof AuthError) setUser(null)
      else console.error(err)
    }
    fetchStats().then(setStats).catch(onError)
    fetchAppointments().then(setAppointments).catch(onError)
    fetchVitalAlerts().then(setVitals).catch(onError)
    fetchLabTests().then(setLabs).catch(onError)
  }, [user])

  async function handleLogout() {
    await logout()
    setStats(null)
    setAppointments([])
    setVitals([])
    setLabs([])
    setAudience('staff')
    setView('dashboard')
    setUser(null)
  }

  if (checking) {
    return <div className="auth-loading">{t('Loading…')}</div>
  }

  if (HAS_SERVER && !user) {
    return (
      <LoginPage
        onLogin={(u) => {
          setChecking(false)
          setUser(u)
        }}
      />
    )
  }

  return (
    <div className="app">
      <Header
        search={search}
        onSearch={setSearch}
        user={HAS_SERVER ? user : null}
        onLogout={handleLogout}
        navOpen={navOpen}
        onMenuToggle={() => setNavOpen((open) => !open)}
      />

      {stats?.demo && (
        <div className="demo-banner">
          {t('Demo data — set')} <code>VITE_FRAPPE_URL</code> {t('in')}{' '}
          <code>.env</code> {t('to connect a Frappe Health server')}
        </div>
      )}

      <nav id="app-nav" className={`nav-tabs${navOpen ? ' is-open' : ''}`}>
        {(audience === 'patient'
          ? [['patient', 'My health']]
          : [
          ['dashboard', 'Dashboard'],
          ['doctor', 'Doctor'],
          ['patient', 'My health'],
          ['kpi', 'KPIs'],
          ['patients', 'Members'],
          ['appointments', 'Appointments'],
          ['vitals', 'Vitals & Measurements'],
          ['labs', 'Lab Tests'],
          ['inpatient', 'Inpatient'],
          ['procedures', 'Procedures'],
          ['observations', 'Observations'],
          ['nursing', 'Nursing'],
          ['requests', 'Requests'],
          ['billing', 'Billing'],
          ['reports', 'Reports'],
          ['masters', 'Masters'],
        ]).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={view === key ? 'active' : ''}
            onClick={() => {
              setView(key)
              setNavOpen(false)
            }}
          >
            {t(label)}
          </button>
        ))}
      </nav>

      <main className="content">
        {view === 'dashboard' ? (
          <>
            <div className="stat-row">
              <StatCard icon={<PatientsIcon />} value={stats?.patients} label={t('Active members')} />
              <StatCard icon={<CalendarIcon />} value={stats?.appointmentsToday} label={t('Appointments today')} />
              <StatCard icon={<StethoscopeIcon />} value={stats?.openEncounters} label={t('Open consultations')} />
              <StatCard icon={<HeartPulseIcon />} value={stats?.vitalsToday} label={t('Vitals recorded')} />
              <StatCard icon={<FlaskIcon />} value={stats?.pendingLabs} label={t('Pending lab tests')} />
              <StatCard icon={<BedIcon />} value={stats?.admitted} label={t('Inpatients admitted')} />
            </div>

            <div className="panel-grid">
              <VitalAlertsPanel vitals={vitals} />
              <AppointmentsPanel appointments={appointments} search={search} />
              <LabPanel labs={labs} />
            </div>
          </>
        ) : view === 'doctor' ? (
          <DoctorPage search={search} onAuthError={() => setUser(null)} />
        ) : view === 'patient' ? (
          <PatientDashboard search={search} onAuthError={() => setUser(null)} />
        ) : view === 'kpi' ? (
          <KpiPage onAuthError={() => setUser(null)} />
        ) : view === 'patients' ? (
          <PatientsPage search={search} onAuthError={() => setUser(null)} />
        ) : view === 'appointments' ? (
          <AppointmentsPage search={search} onAuthError={() => setUser(null)} />
        ) : view === 'vitals' ? (
          <VitalsPage search={search} onAuthError={() => setUser(null)} />
        ) : view === 'labs' ? (
          <LabsPage search={search} onAuthError={() => setUser(null)} />
        ) : view === 'inpatient' ? (
          <InpatientPage search={search} onAuthError={() => setUser(null)} />
        ) : view === 'procedures' ? (
          <ProceduresPage search={search} onAuthError={() => setUser(null)} />
        ) : view === 'observations' ? (
          <ObservationsPage search={search} onAuthError={() => setUser(null)} />
        ) : view === 'nursing' ? (
          <NursingPage search={search} onAuthError={() => setUser(null)} />
        ) : view === 'requests' ? (
          <RequestsPage search={search} onAuthError={() => setUser(null)} />
        ) : view === 'billing' ? (
          <BillingPage search={search} onAuthError={() => setUser(null)} />
        ) : view === 'reports' ? (
          <ReportsPage onAuthError={() => setUser(null)} />
        ) : (
          <MastersPage search={search} onAuthError={() => setUser(null)} />
        )}
      </main>
    </div>
  )
}
