import { useEffect, useState } from 'react'
import { Pause, Play, Square } from 'lucide-react'
import { Btn, Field, Range, Select, Textarea } from '../components/UI.jsx'

export default function TextToSpeech() {
  const ok = typeof window !== 'undefined' && 'speechSynthesis' in window
  const [text, setText] = useState('Hello! This sentence is being read out loud by your browser, with nothing sent to a server.')
  const [voices, setVoices] = useState([])
  const [voice, setVoice] = useState('')
  const [rate, setRate] = useState(1)
  const [pitch, setPitch] = useState(1)
  const [state, setState] = useState('idle')

  useEffect(() => {
    if (!ok) return
    const load = () => { const v = speechSynthesis.getVoices(); setVoices(v); setVoice((p) => p || v.find((x) => x.default)?.name || v[0]?.name || '') }
    load(); speechSynthesis.addEventListener('voiceschanged', load)
    return () => { speechSynthesis.removeEventListener('voiceschanged', load); speechSynthesis.cancel() }
  }, [])

  if (!ok) return <p className="text-sm text-muted">This browser does not support speech synthesis.</p>
  const speak = () => {
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.voice = voices.find((v) => v.name === voice) || null; u.rate = rate; u.pitch = pitch
    u.onend = u.onerror = () => setState('idle')
    speechSynthesis.speak(u); setState('playing')
  }
  return (
    <div className="space-y-4">
      <Textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or paste text to hear it" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Voice"><Select value={voice} onChange={(e) => setVoice(e.target.value)}>{voices.map((v) => <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>)}</Select></Field>
        <Range label="Speed" value={rate} onChange={setRate} min={0.5} max={2} step={0.1} suffix="×" />
        <Range label="Pitch" value={pitch} onChange={setPitch} min={0.5} max={2} step={0.1} />
      </div>
      <div className="flex gap-2">
        <Btn variant="primary" onClick={speak} disabled={!text.trim()}><Play size={15} />Speak</Btn>
        {state === 'playing' ? <Btn onClick={() => { speechSynthesis.pause(); setState('paused') }}><Pause size={15} />Pause</Btn> : state === 'paused' ? <Btn onClick={() => { speechSynthesis.resume(); setState('playing') }}><Play size={15} />Resume</Btn> : null}
        <Btn onClick={() => { speechSynthesis.cancel(); setState('idle') }}><Square size={14} />Stop</Btn>
      </div>
      <p className="text-[13px] text-muted">Voices come from your device, so the list and quality vary by browser and system.</p>
    </div>
  )
}
