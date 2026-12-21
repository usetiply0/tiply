import {Buffer} from 'buffer'
import {createRoot} from 'react-dom/client'
import '@fontsource-variable/sora'
import '@fontsource-variable/manrope'
import './style.css'
window.Buffer=Buffer
import('./App').then(({App})=>createRoot(document.getElementById('root')!).render(<App/>))
