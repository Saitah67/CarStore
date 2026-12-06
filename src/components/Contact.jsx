import { useState } from 'react'
import Navbar from './Navbar'
import { supabase } from '../supabaseClient'

function Contact() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)
    const { error: insertError } = await supabase.from('contact_messages').insert(form)
    setLoading(false)
    if (insertError) {
      setError(insertError.message)
      return
    }
    setForm({ name: '', email: '', phone: '', message: '' })
    setSuccess('Your message has been sent to the CarVista admin.')
  }

  const update = (field) => (event) => setForm({ ...form, [field]: event.target.value })

  return (
    <main className="container my-4">
      <Navbar />
      <section className="card shadow-sm mx-auto my-4 p-4" style={{ maxWidth: 650 }}>
        <h1>Contact CarVista</h1>
        <p>Send a message directly to the admin. We’ll get back to you using your email or phone.</p>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {success && <div className="alert alert-success" role="status">{success}</div>}
        <form onSubmit={handleSubmit}>
          <label className="form-label" htmlFor="contact-name">Name</label>
          <input id="contact-name" className="form-control mb-3" required maxLength={100}
            value={form.name} onChange={update('name')} />
          <label className="form-label" htmlFor="contact-email">Email</label>
          <input id="contact-email" type="email" className="form-control mb-3" required maxLength={254}
            value={form.email} onChange={update('email')} />
          <label className="form-label" htmlFor="contact-phone">Phone (optional)</label>
          <input id="contact-phone" type="tel" className="form-control mb-3" maxLength={40}
            value={form.phone} onChange={update('phone')} />
          <label className="form-label" htmlFor="contact-message">Message</label>
          <textarea id="contact-message" className="form-control mb-3" required maxLength={5000} rows={5}
            value={form.message} onChange={update('message')} />
          <button className="btn btn-success" disabled={loading}>
            {loading ? 'Sending…' : 'Send message'}
          </button>
        </form>
      </section>
    </main>
  )
}

export default Contact
