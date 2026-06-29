import { HashRouter, Routes, Route } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import TitleBar from './components/TitleBar'
import Home from './pages/Home'
import Register from './pages/Register'
import Verify from './pages/Verify'
import Users from './pages/Users'

export default function App() {
  return (
    <HashRouter>
      <div className="flex flex-col h-screen bg-navy-900 text-white overflow-hidden">
        <TitleBar />
        <div className="flex-1 overflow-hidden">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/register" element={<Register />} />
            <Route path="/verify" element={<Verify />} />
            <Route path="/users" element={<Users />} />
          </Routes>
        </div>
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: '#111c35',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '12px',
              fontSize: '14px',
            },
            success: { iconTheme: { primary: '#6366f1', secondary: '#fff' } },
          }}
        />
      </div>
    </HashRouter>
  )
}
