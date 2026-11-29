import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { Spinner } from './components/ui'
import Home from './pages/Home'
import { FaqPage, Terms, Privacy, Contact } from './pages/Info'
import { Login, Register, ForgotPassword, ResetPassword, VerifyEmail } from './pages/Auth'
import { Account, Examples, Gallery, NotFound, Quality, ShareView, TgHome } from './pages/Misc'
import Pricing, { Upgrade } from './pages/Pricing'
import { Dashboard, Letters } from './pages/Docs'

const Editor = lazy(() => import('./pages/Editor'))
const LetterEditor = lazy(() => import('./pages/LetterEditor'))
const AdminApp = lazy(() => import('./admin/AdminApp'))

// The same pages serve the website ("/...") and the Telegram Mini App ("/tg/..."): one codebase, one backend.
const shared = [
  ['templates', <Gallery />], ['examples', <Examples />], ['pricing', <Pricing />], ['upgrade', <Upgrade />],
  ['editor', <Editor />], ['editor/:id', <Editor />], ['letter', <LetterEditor />], ['letter/:id', <LetterEditor />],
  ['dashboard', <Dashboard />], ['letters', <Letters />], ['quality', <Quality />], ['account', <Account />],
  ['login', <Login />], ['register', <Register />], ['forgot-password', <ForgotPassword />], ['reset-password', <ResetPassword />],
  ['verify-email', <VerifyEmail />], ['faq', <FaqPage />], ['terms', <Terms />], ['privacy', <Privacy />], ['contact', <Contact />],
] as const

export default function App() {
  return <Suspense fallback={<div className="flex justify-center p-16"><Spinner /></div>}>
    <Routes>
      <Route path="/" element={<Home />} />
      {shared.map(([p, el]) => <Route key={p} path={`/${p}`} element={el} />)}
      <Route path="/tg" element={<TgHome />} />
      {shared.map(([p, el]) => <Route key={`tg-${p}`} path={`/tg/${p}`} element={el} />)}
      <Route path="/s/:token" element={<ShareView />} />
      <Route path="/admin" element={<AdminApp />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  </Suspense>
}
