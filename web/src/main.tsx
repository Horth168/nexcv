import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/geist'
import '@fontsource/instrument-serif/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import '@fontsource-variable/noto-sans-khmer'
import '@fontsource/noto-sans-sc/400.css'
import '@fontsource/noto-sans-sc/700.css'
import './index.css'
import App from './App'
import { I18nProvider } from './i18n'
import { AppProvider } from './lib/app'
import { initTelegram } from './lib/telegram'
import { ThemeProvider } from './lib/theme'
import { MotionConfig } from 'motion/react'

initTelegram()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <MotionConfig reducedMotion="user">
          <I18nProvider>
            <AppProvider>
              <App />
            </AppProvider>
          </I18nProvider>
        </MotionConfig>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
