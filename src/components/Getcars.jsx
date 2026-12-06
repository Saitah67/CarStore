import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Carousel } from 'react-bootstrap'
import 'bootstrap/dist/css/bootstrap.min.css'
import Navbar from './Navbar'
import { supabase } from '../supabaseClient'
import { addToCart } from './cart'

function Getcars() {
  const [cars, setcars] = useState([])
  const [searchText, setSearchText] = useState('')
  const [activeSearch, setActiveSearch] = useState('')
  const [selectedMake, setSelectedMake] = useState('')
  const [loading, setLoading] = useState("")
  const [error, setError] = useState("")
  const [cartNotice, setCartNotice] = useState("")

  const navigate = useNavigate()

  const getcars = async () => {
    setLoading("Please wait, we are retrieving the cars....")
    setError("")
    const allCars = []
    const pageSize = 500
    let offset = 0
    let totalCount = 0

    while (offset === 0 || offset < totalCount) {
      const { data, count, error } = await supabase
        .from('cars')
        .select('*', { count: 'exact' })
        .order('make', { ascending: true })
        .order('model', { ascending: true })
        .order('id', { ascending: false })
        .range(offset, offset + pageSize - 1)

      if (error) {
        setError(error.message)
        setLoading("")
        return
      }

      allCars.push(...data)
      totalCount = count || 0
      offset += data.length
      if (data.length === 0) break
    }

    setcars(allCars)
    setLoading("")
  }

  useEffect(() => {
    getcars()
  }, [])

  const availableMakes = [...new Set(cars.map((car) => car.make || 'Other'))].sort()
  const normalizedSearch = activeSearch.trim().toLocaleLowerCase()
  const visibleCars = cars.filter((car) => {
    const matchesMake = !selectedMake || (car.make || 'Other') === selectedMake
    const searchableText = `${car.make || ''} ${car.model || ''} ${car.car_name || ''} ${car.car_description || ''}`
      .toLocaleLowerCase()
    return matchesMake && (!normalizedSearch || searchableText.includes(normalizedSearch))
  })

  return (
    <div className='container-fluid p-0 mt-4'>
      <Navbar />

      {/* Carousel */}
      {visibleCars.length > 0 && (
        <Carousel className="mb-4">
          {visibleCars.map((car) => {
            const carTitle = car.make && car.make !== 'Other' && car.model
              ? `${car.make} ${car.model}`
              : car.car_name
            return (
            <Carousel.Item key={car.id}>
              <img
                className="d-block w-100"
                src={car.car_photo}
                alt={carTitle}
                style={{ maxHeight: "500px", objectFit: "cover" }}
              />
              <Carousel.Caption>
                <h3>{carTitle}</h3>
                <p className='text-warning'>Ksh {car.car_cost}</p>
              </Carousel.Caption>
            </Carousel.Item>
            )
          })}
        </Carousel>
      )}

      <h3 className='text-warning bg-success'>Pick out your best car.</h3>

      <section className="container my-4" aria-label="Search and filter cars">
        <form className="row g-2 align-items-end" onSubmit={(event) => {
          event.preventDefault()
          setActiveSearch(searchText)
        }}>
          <div className="col-md-5">
            <label htmlFor="car-search" className="form-label">Search make or model</label>
            <input id="car-search" className="form-control" type="search"
              placeholder="Try BMW X5, Tesla Model 3, Toyota Corolla…"
              value={searchText} onChange={(event) => setSearchText(event.target.value)} />
          </div>
          <div className="col-md-4">
            <label htmlFor="car-make-filter" className="form-label">Filter by make</label>
            <select id="car-make-filter" className="form-select" value={selectedMake}
              onChange={(event) => setSelectedMake(event.target.value)}>
              <option value="">All makes</option>
              {availableMakes.map((make) => <option key={make} value={make}>{make}</option>)}
            </select>
          </div>
          <div className="col-md-3">
            <button type="submit" className="btn btn-success w-100">Search cars</button>
          </div>
        </form>
        <p className="text-muted mt-2 mb-0">
          Searching {cars.length} car{cars.length === 1 ? '' : 's'} in the CarVista catalog.
        </p>
      </section>

      {loading}
      {error}
      {cartNotice && <div className="alert alert-success mx-3" role="status">{cartNotice}</div>}

      {/* cars card designs */}
      <div className='row'>
        {visibleCars.map((car) => {
          const carTitle = car.make && car.make !== 'Other' && car.model
            ? `${car.make} ${car.model}`
            : car.car_name
          return (
          <div className='col-md-3 justify-content-center mb-4' key={car.id}>
            <div className='card shadow card-margin'>
              <img className='mt-4 car_img image' src={car.car_photo} alt={carTitle} />
              <div className='card-body'>
                <h5 className='mt-2'>{carTitle}</h5>
                {car.make && car.make !== 'Other' && <p className="text-muted mb-1">Model: {car.model}</p>}
                <p className='text-muted'>{car.car_description}</p>
                <b className='text-warning'>Ksh.{car.car_cost}</b><br />
                <p className={car.stock > 0 ? 'text-success mb-1' : 'text-danger mb-1'}>
                  {car.stock > 0 ? `${car.stock} in stock` : 'Out of stock'}
                </p>
                <button
                  className='btn btn-outline-success mt-2 w-100'
                  disabled={car.stock < 1}
                  onClick={() => {
                    addToCart(car.id)
                    setCartNotice(`${car.car_name} added to your cart.`)
                  }}
                >
                  Add to cart
                </button>
                <button
                  className='btn btn-primary mt-2 w-100'
                  disabled={car.stock < 1}
                  onClick={() => navigate("/Mpesapayment", { state: { car, fromCart: false } })}
                >
                  Purchase Now
                </button>
              </div>
            </div>
          </div>
          )
        })}
        {!loading && !error && visibleCars.length === 0 &&
          <p className="col-12 text-center py-4">No cars match your search. Try another make or model.</p>}
      </div>
    </div>
  )
}

export default Getcars
