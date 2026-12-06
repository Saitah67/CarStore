import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Navbar from './Navbar'
import { getCart, removeFromCart } from './cart'
import { supabase } from '../supabaseClient'

function Cart() {
  const [ids, setIds] = useState(getCart)
  const [cars, setCars] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    const refresh = () => setIds(getCart())
    window.addEventListener('carvista-cart-change', refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener('carvista-cart-change', refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])

  useEffect(() => {
    let active = true
    const loadCars = async () => {
      setError('')
      if (!ids.length) {
        setCars([])
        return
      }
      setLoading(true)
      const { data, error: fetchError } = await supabase.from('cars').select('*').in('id', ids)
      if (!active) return
      setLoading(false)
      if (fetchError) {
        setError(fetchError.message)
        return
      }
      const byId = new Map(data.map((car) => [String(car.id), car]))
      setCars(ids.map((id) => byId.get(id)).filter(Boolean))
    }
    loadCars()
    return () => { active = false }
  }, [ids])

  const remove = (id) => {
    removeFromCart(id)
    setIds(getCart())
  }

  return (
    <main className="container my-4">
      <Navbar />
      <h1 className="my-4">Your cart</h1>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {loading && <p>Loading your cart…</p>}
      {!loading && cars.length === 0 && (
        <p>Your cart is empty. <Link to="/">Browse available cars</Link>.</p>
      )}
      <div className="row">
        {cars.map((car) => (
          <div className="col-md-6 col-lg-4 mb-3" key={car.id}>
            <div className="card h-100">
              <img src={car.car_photo} alt={car.car_name} className="card-img-top image" />
              <div className="card-body">
                <h2 className="h5">{car.car_name}</h2>
                <p>Ksh {Number(car.car_cost).toLocaleString()}</p>
                <p>{car.stock > 0 ? `${car.stock} in stock` : 'Out of stock'}</p>
                <button className="btn btn-success me-2" disabled={car.stock < 1}
                  onClick={() => navigate('/Mpesapayment', { state: { car, fromCart: true } })}>
                  Buy this car
                </button>
                <button className="btn btn-outline-danger" onClick={() => remove(car.id)}>Remove</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </main>
  )
}

export default Cart
