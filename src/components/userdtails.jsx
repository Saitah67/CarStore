import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

const UserDetails = () => {
  const [user, setUser] = useState(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => listener.subscription.unsubscribe()
  }, [])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setUser(null)
  }

  return (
    <div className="d-flex justify-content-end align-items-center p-3  text-light">

      {user ? (
        <div className="d-flex align-items-center gap-3">

          <div className="fw-bold">
            👋 Hello, {user.user_metadata?.username || user.email}
          </div>

          <button
            className="btn btn-danger btn-sm"
            onClick={handleLogout}
          >
            Logout
          </button>

        </div>
      ) : (
        <div className="text-muted">
          Not logged in
        </div>
      )}

    </div>
  )
}

export default UserDetails
