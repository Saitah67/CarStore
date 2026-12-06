import { useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from './Navbar'
import { supabase } from '../supabaseClient'

function Addcars() {
  const [car_name, setcarName] = useState("")
  const [car_description, setcarDescription] = useState("")
  const [car_cost, setcarCost] = useState("")
  const [car_photo, setcarPhoto] = useState(null)

  const [loading, setLoading] = useState("")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const handleSubmit = async (e) => {
    e.preventDefault()
    const form = e.target
    setError("")
    setSuccess("")
    setLoading("Please wait...")

    try {
      // only signed-in users may add cars (the database enforces this too)
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error("Please sign in first to add a car.")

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
        car_name,
        car_description,
        car_cost: Number(car_cost),
        car_photo: urlData.publicUrl,
      })
      if (insertError) throw insertError

      setSuccess("Car added successfully")
      form.reset()
      setcarName(""); setcarDescription(""); setcarCost(""); setcarPhoto(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading("")
    }
  }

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
          <input type="text" placeholder='Enter car Name' className='form-control' required
            onChange={(e) => setcarName(e.target.value)} /><br /><br />

          <textarea placeholder='Car description' className='form-control' required
            onChange={(e) => setcarDescription(e.target.value)}></textarea><br /><br />

          <input type="number" placeholder='car cost' className='form-control' required min={1}
            onChange={(e) => setcarCost(e.target.value)} /><br /><br />

          <input type="file" accept="image/jpeg,image/png,image/webp" className='form-control' required
            onChange={(e) => setcarPhoto(e.target.files[0])} /><br /><br />

          <input type="submit" value="Submit" disabled={!!loading} className='btn btn-primary w-75' />
        </form>
      </div>
    </div>
  )
}

export default Addcars
