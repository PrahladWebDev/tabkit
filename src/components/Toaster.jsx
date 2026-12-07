import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'

export default function Toaster() {
  const [msg, setMsg] = useState(null)
  useEffect(() => {
    let t
    const h = (e) => { setMsg(e.detail); clearTimeout(t); t = setTimeout(() => setMsg(null), 1600) }
    window.addEventListener('tk-toast', h)
    return () => { window.removeEventListener('tk-toast', h); clearTimeout(t) }
  }, [])
  if (!msg) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4" role="status" aria-live="polite">
      <div className="flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-bg shadow-lg"><Check size={15} />{msg}</div>
    </div>
  )
}
