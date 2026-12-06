import React, { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Navbar from './Navbar'
import { supabase } from '../supabaseClient'
import { PAYMENT_PHONE } from '../config'
import { removeFromCart } from './cart'

const MpesaPayment = () => {
  const location = useLocation()
  const car = location.state?.car

  const [phone, setPhone] = useState("")
  const [code, setCode] = useState("")
  const [loading, setLoading] = useState("")
  const [success, setSuccess] = useState("")
  const [error, setError] = useState("")

  if (!car) {
    return <h3>No car selected. Go back and try again.</h3>
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError("")
    setSuccess("")
    setLoading("Submitting your payment details...")

    const { error } = await supabase.rpc('place_order', {
      p_car_id: car.id,
      p_phone: phone,
      p_mpesa_code: code,
    })

    setLoading("")
    if (error) {
      if (error.message.includes('duplicate key')) {
        setError("That M-Pesa code has already been used. Check the code in your SMS.")
      } else {
        setError(error.message)
      }
      return
    }

    if (location.state?.fromCart) removeFromCart(car.id)
    setSuccess("Thank you! We received your payment details and will confirm your order shortly.")
  }

  return (
    <div className='row justify-content-center mt-2'>
      <Navbar />

      {loading && <p className="container" role="status">{loading}</p>}
      {error && <div className="container alert alert-danger" role="alert">{error}</div>}

      <div className='col-md-6 card shadow m-2 p-4 bg-success text-light mb-2'>
        <h3>PAY WITH M-PESA</h3>
        <img src={car.car_photo} alt={car.car_name} height={450} />

        <div>
          <h5>Car Name: {car.car_name}</h5>
          <p>Car cost: Ksh {Number(car.car_cost).toLocaleString()}</p>

          {success ? (
            <div className='alert alert-light text-dark'>
              {success}<br />
              <Link to="/" className='btn btn-dark mt-2'>Back to cars</Link>
            </div>
          ) : (
            <>
              <div className='alert alert-light text-dark'>
                <b>How to pay</b>
                <ol className='mb-0'>
                  <li>Open M-Pesa and choose <b>Send Money</b>.</li>
                  <li>Send <b>Ksh {Number(car.car_cost).toLocaleString()}</b> to <b>{PAYMENT_PHONE}</b>.</li>
                  <li>Enter the number you paid from and the code from the M-Pesa SMS below.</li>
                </ol>
              </div>

              <form onSubmit={handleSubmit}>
                <input
                  type="tel"
                  placeholder='Phone number you paid from, e.g. 0712345678'
                  className='form-control'
                  required
                  onChange={(e) => setPhone(e.target.value)}
                /><br />

                <input
                  type="text"
                  placeholder='M-Pesa code, e.g. SGH7K2L9QX'
                  className='form-control'
                  required
                  maxLength={10}
                  minLength={10}
                  style={{ textTransform: 'uppercase' }}
                  onChange={(e) => setCode(e.target.value)}
                /><br />

                <button className='btn btn-primary w-75 m-2' disabled={!!loading}>
                  I have paid
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default MpesaPayment
