import { useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from './Navbar'
import { supabase } from '../supabaseClient'

function Signup() {
  const [username, setUsername] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [password, setPassword] = useState("")

  const [loading, setLoading] = useState("")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError("")
    setSuccess("")
    setLoading("Please wait...")

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { username, phone } }, // saved as user metadata
    })

    setLoading("")
    if (error) {
      setError(error.message)
      return
    }
    setSuccess(
      data.session
        ? "Account created! You can now sign in."
        : "Account created! Check your email to confirm your account, then sign in."
    )
  }

  return (
    <div className='row justify-content-center'>
      <Navbar />

      <div className='col-md-6 card shadow m-2 p-4 bg-success'>
        <h1>Signup</h1>

        {loading}<br />
        {error}<br />
        {success}<br />

        <form onSubmit={handleSubmit}>
          <input type="text" placeholder='Enter Username' className='form-control' required
            onChange={(e) => setUsername(e.target.value)} /><br /><br />
          <input type="email" placeholder='Enter Email' className='form-control' required
            onChange={(e) => setEmail(e.target.value)} /><br /><br />
          <input type="tel" placeholder='Enter Phone Number' className='form-control' required
            onChange={(e) => setPhone(e.target.value)} /><br /><br />
          <input type="password" placeholder='Enter Password (min 6 characters)' className='form-control' required minLength={6}
            onChange={(e) => setPassword(e.target.value)} /><br /><br />
          <input type="submit" value="Signup" disabled={!!loading} className='btn btn-primary w-75' /><br /><br />

          Already have an account? <Link to='/signin' className='text-light'>Signin</Link>
        </form>
      </div>
    </div>
  )
}

export default Signup
