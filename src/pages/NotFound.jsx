import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <h1 className="font-display text-4xl font-extrabold">That tool doesn’t exist</h1>
      <p className="mt-3 text-muted">The link may be old or mistyped. Search from the home page to find what you need.</p>
      <Link to="/" className="btn btn-primary mt-6">Go to all tools</Link>
    </div>
  )
}
