import { useEffect, useRef, useState } from 'react'
import { useLang } from '../i18n/LanguageContext'

// Domain argument for JitsiMeetExternalAPI. No scheme. The script stays on this host.
export const MEET_DOMAIN = 'zyta.net:8443'
const SCRIPT = `https://${MEET_DOMAIN}/external_api.js`
const CLOSED = new Set(['Cancelled', 'Closed', 'Checked Out', 'No Show', 'Completed'])

export function canJoinVideo(row) {
  if (!row?.video_room) return false
  if (row.video_open === 0 || row.video_open === false) return false
  if (CLOSED.has(row.status) || CLOSED.has(row.journey_status)) return false
  return true
}

function meetDomain(host) {
  const value = String(host || '')
    .trim()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
  if (!value || value === 'meet.jit.si') return MEET_DOMAIN
  return value
}

function loadJitsi() {
  const ready = document.querySelector(`script[data-jitsi-src="${SCRIPT}"]`)
  if (window.JitsiMeetExternalAPI && ready) return Promise.resolve(window.JitsiMeetExternalAPI)
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-jitsi-src="${SCRIPT}"]`)
    if (existing) {
      existing.addEventListener('load', () => resolve(window.JitsiMeetExternalAPI))
      existing.addEventListener('error', () => reject(new Error('video')))
      return
    }
    const script = document.createElement('script')
    script.src = SCRIPT
    script.async = true
    script.dataset.jitsi = '1'
    script.dataset.jitsiSrc = SCRIPT
    script.onload = () => resolve(window.JitsiMeetExternalAPI)
    script.onerror = () => reject(new Error('video'))
    document.body.appendChild(script)
  })
}

function listen(api, event, handler) {
  if (typeof api.addEventListener === 'function') api.addEventListener(event, handler)
  else api.addListener?.(event, handler)
}

export default function VideoConsult({ room, host = MEET_DOMAIN, displayName, onClose, t }) {
  const { lang } = useLang()
  const node = useRef(null)
  const apiRef = useRef(null)
  const onCloseRef = useRef(onClose)
  const [failed, setFailed] = useState(false)
  const [phase, setPhase] = useState('prejoin')
  const domain = meetDomain(host)
  const name = displayName || 'Health Passport'
  const link = `https://${domain}/${encodeURIComponent(room)}#config.prejoinPageEnabled=true&config.disableDeepLinking=true&config.p2p.enabled=true&userInfo.displayName=${encodeURIComponent(name)}`
  onCloseRef.current = onClose

  useEffect(() => {
    let cancelled = false
    loadJitsi()
      .then((API) => {
        if (cancelled || !node.current || !API) {
          if (!cancelled) setFailed(true)
          return
        }
        const api = new API(domain, {
          roomName: room,
          parentNode: node.current,
          width: '100%',
          height: '100%',
          lang: lang === 'th' ? 'th' : 'en',
          userInfo: { displayName: name },
          configOverwrite: {
            prejoinPageEnabled: true,
            prejoinConfig: { enabled: true },
            disableDeepLinking: true,
            deeplinking: { disabled: true },
            disableInviteFunctions: true,
            startWithAudioMuted: false,
            startWithVideoMuted: false,
            enableIceRestart: true,
            enableLobby: false,
            // A doctor and a patient connect directly. The bridge is the fallback.
            p2p: {
              enabled: true,
              stunServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' },
              ],
              codecPreferenceOrder: ['VP8', 'H264', 'VP9', 'AV1'],
              mobileCodecPreferenceOrder: ['VP8', 'H264', 'VP9', 'AV1'],
            },
            videoQuality: {
              codecPreferenceOrder: ['VP8', 'H264', 'VP9', 'AV1'],
              mobileCodecPreferenceOrder: ['VP8', 'H264', 'VP9', 'AV1'],
            },
            subject: 'Health Passport consultation',
            toolbarButtons: ['microphone', 'camera', 'chat', 'raisehand', 'tileview', 'hangup', 'fullscreen'],
          },
          interfaceConfigOverwrite: {
            MOBILE_APP_PROMO: false,
          },
        })
        apiRef.current = api
        try {
          api.executeCommand('displayName', name)
          api.executeCommand('subject', 'Health Passport consultation')
        } catch {
          /* commands are optional until the iframe is ready */
        }
        let others = 0
        listen(api, 'videoConferenceJoined', () => {
          if (cancelled) return
          setPhase(others > 0 ? 'together' : 'connected')
          try {
            api.executeCommand('setTileView', true)
          } catch {
            /* tile view is optional */
          }
          // Prejoin can leave both people muted, so neither side hears the other.
          Promise.all([
            api.isAudioMuted?.() ?? Promise.resolve(false),
            api.isVideoMuted?.() ?? Promise.resolve(false),
          ]).then(([audioMuted, videoMuted]) => {
            if (cancelled) return
            if (audioMuted) api.executeCommand('toggleAudio')
            if (videoMuted) api.executeCommand('toggleVideo')
          }).catch(() => {})
        })
        listen(api, 'participantJoined', () => {
          others += 1
          if (!cancelled) setPhase('together')
        })
        listen(api, 'participantLeft', () => {
          others = Math.max(0, others - 1)
          if (!cancelled && others === 0) setPhase('connected')
        })
        listen(api, 'readyToClose', () => {
          try {
            api.dispose()
          } catch {
            /* the iframe may already be gone */
          }
          if (apiRef.current === api) apiRef.current = null
          onCloseRef.current?.()
        })
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
      try {
        apiRef.current?.dispose?.()
      } catch {
        /* the iframe may already be gone */
      }
      apiRef.current = null
    }
  }, [room, domain, name, lang])

  const phaseNote = {
    prejoin: 'Press Join meeting in the video window. You are not connected until you do, and the other person must do the same.',
    connected: 'You are in the call. Waiting for the other person to press Join meeting.',
    together: 'The other person is in the call.',
  }[phase]

  function leave() {
    const api = apiRef.current
    try {
      api?.executeCommand?.('hangup')
    } catch {
      /* already disconnected */
    }
    onClose?.()
  }

  return (
    <div className="video-shell">
      <div className="video-bar">
        <strong>{t('Online video consultation')}</strong>
        <button type="button" className="btn-secondary" onClick={leave}>{t('Leave call')}</button>
      </div>
      <p className="detail-note">{t(phaseNote)}</p>
      {failed ? (
        <p className="login-error">
          {t('The video room could not be embedded.')}{' '}
          <a href={link} target="_blank" rel="noreferrer">{t('Open the video room')}</a>
        </p>
      ) : (
        <div className="video-frame" ref={node} />
      )}
    </div>
  )
}
