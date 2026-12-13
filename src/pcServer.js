// Where to find the PC's dev/preview server from any device on the same
// Wi-Fi -- used by backups, the update check, and progress sync.
export const isPhone = () => !!window.Capacitor?.isNativePlatform?.()

// A page served over HTTPS is blocked by the browser from fetching plain
// HTTP (mixed content) -- that's the iPhone PWA (installed from GitHub
// Pages) and GitHub Pages itself. The Android app is NOT affected even
// though its own WebView origin is also "https://localhost" by Capacitor's
// default: Capacitor explicitly allows mixed content in its native WebView
// (this is how backups/update-checks have always reached the PC over plain
// HTTP), so it must keep using the plain port, never the HTTPS mirror (which
// only serves /api/sync, not backups/version.json/releases).
const isSecurePage = typeof location !== 'undefined' && location.protocol === 'https:'
const needsHttpsMirror = isSecurePage && !isPhone()

export const PC_SERVER = needsHttpsMirror ? 'https://192.168.1.2:8443' : 'http://192.168.1.2:5173'
