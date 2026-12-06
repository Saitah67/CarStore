import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Navbar from './Navbar'
import { supabase } from '../supabaseClient'

function Signin() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")

  const [loading, setLoading] = useState("")
  const [error, setError] = useState("")

  const navigate = useNavigate()

  const handleSignin = async (e) => {
    e.preventDefault()
    setError("")
    setLoading("Please wait...")

    const { error } = await supabase.auth.signInWithPassword({ email, password })

    setLoading("")
    if (error) {
      setError(error.message)
      return
    }

    // Navbar picks up the new session automatically
    navigate("/")
  }

  return (
    <div className='row justify-content-center'>
      <Navbar />

      {loading}
      {error}

      <div className='col-md-6 card shadow m-2 p-4 bg-success'>
        <h1>Signin</h1>

        <form onSubmit={handleSignin}>
          <input type="email" placeholder='Enter email' className='form-control' required
            onChange={(e) => setEmail(e.target.value)} /><br /><br />
          <input type="password" placeholder='Password' className='form-control' required
            onChange={(e) => setPassword(e.target.value)} /><br /><br />
          <input type="submit" value={loading ? "Login..." : "Signin"} disabled={!!loading} className='btn btn-primary w-75' /><br /><br />
          Dont have an account? <Link to="/Signup" className='text-light'>Signup</Link>
        </form>
      </div>
    </div>
  )
}

export default Signin
