import { SearchIcon, ChevronDown, CalendarIcon, MenuIcon, CloseIcon } from './Icons'
import { useLang } from '../i18n/LanguageContext'
import logo from '../assets/bps-logo.png'

export default function Header({ search, onSearch, user, onLogout, navOpen, onMenuToggle }) {
  const { lang, setLang, t } = useLang()

  const today = new Date().toLocaleDateString(
    lang === 'th' ? 'th-TH' : 'en-GB',
    { day: 'numeric', month: 'short', year: 'numeric' },
  )

  return (
    <header className="header">
      <div className="brand">
        <img src={logo} alt="BPS Tech" className="brand-mark" />
        <span className="brand-text">Health Passport</span>
      </div>

      <div className="header-controls">
        <label className="search-box">
          <SearchIcon />
          <input
            placeholder={t('Find members')}
            value={search}
            onChange={(e) => onSearch(e.target.value)}
          />
        </label>

        <button className="select-box hide-sm" type="button">
          {t('All Departments')} <ChevronDown />
        </button>

        <div className="date-box hide-sm">
          {today}
          <span className="date-icon"><CalendarIcon /></span>
        </div>
      </div>

      <div className="header-actions">
        <div className="lang-toggle">
          <button
            type="button"
            className={lang === 'th' ? 'active' : ''}
            onClick={() => setLang('th')}
          >
            ไทย
          </button>
          <button
            type="button"
            className={lang === 'en' ? 'active' : ''}
            onClick={() => setLang('en')}
          >
            EN
          </button>
        </div>

        {user && (
          <div className="user-chip">
            <span className="user-avatar">{user.charAt(0).toUpperCase()}</span>
            <span className="user-name">{user}</span>
            <button type="button" className="logout-btn" onClick={onLogout}>
              {t('Logout')}
            </button>
          </div>
        )}

        <button
          type="button"
          className="menu-btn"
          aria-label={navOpen ? t('Close menu') : t('Open menu')}
          aria-expanded={navOpen}
          aria-controls="app-nav"
          onClick={onMenuToggle}
        >
          {navOpen ? <CloseIcon /> : <MenuIcon />}
        </button>
      </div>
    </header>
  )
}
