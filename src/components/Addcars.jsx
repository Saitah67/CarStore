import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from './Navbar'
import { supabase } from '../supabaseClient'

function Addcars() {
  const [make, setMake] = useState("")
  const [model, setModel] = useState("")
  const [car_description, setcarDescription] = useState("")
  const [car_cost, setcarCost] = useState("")
  const [stock, setStock] = useState("1")
  const [car_photo, setcarPhoto] = useState(null)

  const [loading, setLoading] = useState("")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [access, setAccess] = useState("checking")

  useEffect(() => {
    let active = true
    const checkAccess = async () => {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      if (sessionError) {
        if (active) {
          setError(sessionError.message)
          setAccess("denied")
        }
        return
      }
      if (!sessionData.session) {
        if (active) setAccess("signed-out")
        return
      }
      const { data, error: adminError } = await supabase.rpc("is_admin")
      if (!active) return
      if (adminError) {
        setError(adminError.message)
        setAccess("denied")
      } else {
        setAccess(data ? "admin" : "denied")
      }
    }
    checkAccess()
    return () => { active = false }
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    const form = e.target
    setError("")
    setSuccess("")
    setLoading("Please wait...")

    try {
      // The database enforces the admin role as well as this page guard.
      const { data: { session } } = await supabase.auth.getSession()
      if (!session || access !== "admin") throw new Error("Only an assigned admin can add cars.")

      // 1. upload the photo to Storage
      const safeName = car_photo.name.replace(/[^a-zA-Z0-9._-]/g, "_")
      const path = `${Date.now()}-${safeName}`
      const { error: uploadError } = await supabase.storage
        .from('car-photos')
        .upload(path, car_photo)
      if (uploadError) throw uploadError

      // 2. get its public URL
      const { data: urlData } = supabase.storage.from('car-photos').getPublicUrl(path)

      // 3. save the car
      const { error: insertError } = await supabase.from('cars').insert({
        car_name: `${make.trim()} ${model.trim()}`,
        make: make.trim(),
        model: model.trim(),
        car_description,
        car_cost: Number(car_cost),
        stock: Number(stock),
        car_photo: urlData.publicUrl,
      })
      if (insertError) throw insertError

      setSuccess("Car added successfully")
      form.reset()
      setMake(""); setModel(""); setcarDescription(""); setcarCost(""); setStock("1"); setcarPhoto(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading("")
    }
  }

  if (access === "checking") return <><Navbar /><main className="container"><p>Checking admin access…</p></main></>
  if (access !== "admin") return <><Navbar /><main className="container my-4">
    <div className="alert alert-danger">{access === "signed-out" ? "Sign in with the admin account to add cars." : "Only an assigned admin can add cars."}</div>
    <Link to={access === "signed-out" ? "/signin" : "/"} className="btn btn-success">
      {access === "signed-out" ? "Admin sign in" : "Return to cars"}
    </Link>
    {error && <p role="alert" className="mt-3">{error}</p>}
  </main></>

  return (
    <div className='row justify-content-center'>
      <Navbar />
      <div className='col-md-6 card shadow m-2 p-4 bg-success'>
        <h1>Upload cars</h1>

        {error}
        {loading}
        {success}

        <nav>
          <Link to="/" className='btn btn-dark'>Get all cars</Link>
        </nav>

        <form onSubmit={handleSubmit} className='mt-3'>
          <label className="form-label" htmlFor="car-make">Make / manufacturer</label>
          <input id="car-make" type="text" placeholder="e.g. BMW, Mercedes-Benz, Tesla, Toyota, Ferrari"
            className="form-control" list="car-makes" required maxLength={80}
            value={make} onChange={(e) => setMake(e.target.value)} />
          <datalist id="car-makes">
            {['BMW', 'Mercedes-Benz', 'Tesla', 'Toyota', 'Ferrari', 'Audi', 'Honda', 'Ford', 'Lexus', 'Porsche', 'Nissan']
              .map((brand) => <option value={brand} key={brand} />)}
          </datalist><br />

          <label className="form-label" htmlFor="car-model">Model</label>
          <input id="car-model" type="text" placeholder="e.g. X5, Model 3, Corolla, 488 GTB"
            className="form-control" required maxLength={100}
            value={model} onChange={(e) => setModel(e.target.value)} /><br /><br />

          <textarea placeholder='Car description' className='form-control' required
            onChange={(e) => setcarDescription(e.target.value)}></textarea><br /><br />

          <input type="number" placeholder='car cost' className='form-control' required min={1}
            onChange={(e) => setcarCost(e.target.value)} /><br /><br />

          <input type="number" placeholder='Quantity in stock' className='form-control' required min={0} step={1} value={stock}
            onChange={(e) => setStock(e.target.value)} /><br /><br />

          <input type="file" accept="image/jpeg,image/png,image/webp" className='form-control' required
            onChange={(e) => setcarPhoto(e.target.files[0])} /><br /><br />

          <input type="submit" value="Submit" disabled={!!loading} className='btn btn-primary w-75' />
        </form>
      </div>
    </div>
  )
}

export default Addcars
