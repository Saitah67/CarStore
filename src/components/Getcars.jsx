import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Carousel } from 'react-bootstrap'
import 'bootstrap/dist/css/bootstrap.min.css'
import Navbar from './Navbar'
import { supabase } from '../supabaseClient'

function Getcars() {
  const [cars, setcars] = useState([])
  const [loading, setLoading] = useState("")
  const [error, setError] = useState("")

  const navigate = useNavigate()

  const getcars = async () => {
    setLoading("Please wait, we are retrieving the cars....")
    const { data, error } = await supabase
      .from('cars')
      .select('*')
      .order('id', { ascending: false })

    if (error) setError(error.message)
    else setcars(data)
    setLoading("")
  }

  useEffect(() => {
    getcars()
  }, [])

  return (
    <div className='container-fluid p-0 mt-4'>
      <Navbar />

      {/* Carousel */}
      {cars.length > 0 && (
        <Carousel className="mb-4">
          {cars.map((car) => (
            <Carousel.Item key={car.id}>
              <img
                className="d-block w-100"
                src={car.car_photo}
                alt={car.car_name}
                style={{ maxHeight: "500px", objectFit: "cover" }}
              />
              <Carousel.Caption>
                <h3>{car.car_name}</h3>
                <p className='text-warning'>Ksh {car.car_cost}</p>
              </Carousel.Caption>
            </Carousel.Item>
          ))}
        </Carousel>
      )}

      <h3 className='text-warning bg-success'>Pick out your best car.</h3>

      {loading}
      {error}

      {/* cars card designs */}
      <div className='row'>
        {cars.map((car) => (
          <div className='col-md-3 justify-content-center mb-4' key={car.id}>
            <div className='card shadow card-margin'>
              <img className='mt-4 car_img image' src={car.car_photo} alt={car.car_name} />
              <div className='card-body'>
                <h5 className='mt-2'>{car.car_name}</h5>
                <p className='text-muted'>{car.car_description}</p>
                <b className='text-warning'>Ksh.{car.car_cost}</b><br />
                <button
                  className='btn btn-primary mt-2 w-100'
                  onClick={() => navigate("/Mpesapayment", { state: { car } })}
                >
                  Purchase Now
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default Getcars
