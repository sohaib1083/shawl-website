import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
// Makes the shop installable and lets it open without internet. After loading, so the first visit is not slowed down.
if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
createRoot(document.getElementById('root')!).render(<App />)
