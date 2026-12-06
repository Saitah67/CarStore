import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Navbar from './Navbar'
import { supabase } from '../supabaseClient'

function AdminDashboard() {
  const [access, setAccess] = useState('checking')
  const [cars, setCars] = useState([])
  const [orders, setOrders] = useState([])
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError('')
    const [carsResult, ordersResult, messagesResult] = await Promise.all([
      supabase.from('cars').select('*').order('stock', { ascending: true }),
      supabase.from('orders')
        .select('id, car_id, buyer_id, phone, mpesa_code, amount, status, created_at')
        .order('created_at', { ascending: false }),
      supabase.from('contact_messages').select('*').order('created_at', { ascending: false }),
    ])
    setLoading(false)
    const failed = [carsResult, ordersResult, messagesResult].find((result) => result.error)
    if (failed) {
      setError(failed.error.message)
      return
    }
    setCars(carsResult.data)
    setOrders(ordersResult.data)
    setMessages(messagesResult.data)
  }, [])

  useEffect(() => {
    let active = true
    const checkAccess = async () => {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      if (sessionError) {
        if (active) {
          setError(sessionError.message)
          setAccess('denied')
        }
        return
      }
      if (!sessionData.session) {
        if (active) setAccess('signed-out')
        return
      }
      const { data, error: adminError } = await supabase.rpc('is_admin')
      if (!active) return
      if (adminError) {
        setError(adminError.message)
        setAccess('denied')
      } else {
        setAccess(data ? 'admin' : 'denied')
      }
    }
    checkAccess()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (access === 'admin') loadDashboard()
  }, [access, loadDashboard])

  const carStats = useMemo(() => {
    const counts = new Map()
    orders.filter((order) => order.status !== 'rejected').forEach((order) => {
      counts.set(String(order.car_id), (counts.get(String(order.car_id)) || 0) + 1)
    })
    return cars.map((car) => ({ ...car, soldCount: counts.get(String(car.id)) || 0 }))
  }, [cars, orders])

  const groupedInventory = useMemo(() => {
    const makes = new Map()
    carStats.forEach((car) => {
      const make = car.make?.trim() || 'Other'
      const model = car.model?.trim() || car.car_name
      const makeKey = make.toLocaleLowerCase()
      const modelKey = model.toLocaleLowerCase()
      if (!makes.has(makeKey)) {
        makes.set(makeKey, { make, totalStock: 0, models: new Map() })
      }
      const makeGroup = makes.get(makeKey)
      if (!makeGroup.models.has(modelKey)) {
        makeGroup.models.set(modelKey, { model, stock: 0, orderCount: 0, listings: [] })
      }
      const modelGroup = makeGroup.models.get(modelKey)
      modelGroup.stock += Number(car.stock)
      modelGroup.orderCount += car.soldCount
      modelGroup.listings.push(car)
      makeGroup.totalStock += Number(car.stock)
    })

    return [...makes.values()]
      .map((group) => ({
        ...group,
        models: [...group.models.values()].sort((a, b) => b.stock - a.stock),
      }))
      .sort((a, b) => a.make.localeCompare(b.make))
  }, [carStats])

  const updateCarListing = async (car, makeValue, modelValue, stockValue) => {
    const make = makeValue.trim()
    const model = modelValue.trim()
    const stock = Number(stockValue)
    if (!make || !model) {
      setError('Enter both a manufacturer and a model.')
      return
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setError('Stock must be a whole number of zero or more.')
      return
    }
    setError('')
    setNotice('')
    const { error: updateError } = await supabase.from('cars').update({
      make,
      model,
      stock,
      car_name: `${make} ${model}`,
    }).eq('id', car.id)
    if (updateError) {
      setError(updateError.message)
      return
    }
    setNotice(`${make} ${model} and stock quantity saved.`)
    await loadDashboard()
  }

  const deleteCar = async (car) => {
    const label = `${car.make || 'Other'} ${car.model || car.car_name}`
    if (!window.confirm(`Permanently delete ${label} from inventory? This cannot be undone.`)) return

    setError('')
    setNotice('')
    const { error: deleteError } = await supabase.from('cars').delete().eq('id', car.id)
    if (deleteError) {
      setError(
        deleteError.code === '23503'
          ? `${label} has order history and cannot be deleted. Its stock can still be set to zero.`
          : deleteError.message
      )
      return
    }

    const photoMarker = '/storage/v1/object/public/car-photos/'
    const photoMarkerIndex = car.car_photo?.indexOf(photoMarker) ?? -1
    let photoCleanupMessage = ''
    if (photoMarkerIndex >= 0) {
      const photoPath = decodeURIComponent(car.car_photo.slice(photoMarkerIndex + photoMarker.length))
      const { error: photoError } = await supabase.storage.from('car-photos').remove([photoPath])
      if (photoError) photoCleanupMessage = ` The listing was deleted, but its photo could not be removed: ${photoError.message}`
    }

    setNotice(`${label} deleted from inventory.${photoCleanupMessage}`)
    await loadDashboard()
  }

  const updateOrder = async (orderId, status) => {
    setError('')
    setNotice('')
    const { error: updateError } = await supabase.rpc('update_order_status', {
      p_order_id: orderId,
      p_status: status,
    })
    if (updateError) {
      setError(updateError.message)
      return
    }
    setNotice('Order status updated.')
    await loadDashboard()
  }

  const updateMessage = async (id, status) => {
    setError('')
    setNotice('')
    const { error: updateError } = await supabase
      .from('contact_messages').update({ status }).eq('id', id)
    if (updateError) {
      setError(updateError.message)
      return
    }
    setNotice('Message status updated.')
    await loadDashboard()
  }

  if (access === 'checking') {
    return <><Navbar /><main className="container my-4"><p>Checking admin access…</p></main></>
  }
  if (access === 'signed-out') {
    return (
      <><Navbar /><main className="container my-4">
        <div className="alert alert-warning">Sign in with the admin account to open this page.</div>
        <Link className="btn btn-success" to="/signin">Admin sign in</Link>
      </main></>
    )
  }
  if (access !== 'admin') {
    return <><Navbar /><main className="container my-4">
      <div className="alert alert-danger">This page is only available to an assigned admin.</div>
      {error && <p role="alert">{error}</p>}
      <Link to="/">Return to the car listings</Link>
    </main></>
  }

  const inventoryModels = groupedInventory.flatMap((group) =>
    group.models.map((model) => ({ ...model, make: group.make }))
  )
  const totalStock = groupedInventory.reduce((total, group) => total + group.totalStock, 0)
  const sortedBySales = [...carStats].sort((a, b) => b.soldCount - a.soldCount)
  const mostStock = [...inventoryModels].sort((a, b) => b.stock - a.stock)[0]
  const leastStock = [...inventoryModels].sort((a, b) => a.stock - b.stock)[0]

  return (
    <main className="container my-4">
      <Navbar />
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 my-4">
        <h1 className="mb-0">Admin dashboard</h1>
        <Link className="btn btn-success" to="/addcars">Add a car</Link>
      </div>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {loading && <p>Refreshing dashboard…</p>}

      <section className="row g-3 mb-4" aria-label="Inventory and sales summary">
        <div className="col-md-3"><div className="card card-body h-100">
          <strong>Car models</strong><span>{inventoryModels.length}</span>
        </div></div>
        <div className="col-md-3"><div className="card card-body h-100">
          <strong>Total in stock</strong><span>{totalStock}</span>
        </div></div>
        <div className="col-md-3"><div className="card card-body h-100">
          <strong>Most in stock</strong><span>{mostStock ? `${mostStock.make} ${mostStock.model} (${mostStock.stock})` : '—'}</span>
        </div></div>
        <div className="col-md-3"><div className="card card-body h-100">
          <strong>Least in stock</strong><span>{leastStock ? `${leastStock.make} ${leastStock.model} (${leastStock.stock})` : '—'}</span>
        </div></div>
      </section>

      <section className="mb-5">
        <h2>Inventory by manufacturer and model</h2>
        <p>Sales count includes pending and confirmed orders; rejected orders are excluded.</p>
        {!groupedInventory.length && <p>No cars have been added to inventory.</p>}
        {groupedInventory.map((group) => {
          const mostInMake = group.models[0]
          const leastInMake = [...group.models].sort((a, b) => a.stock - b.stock)[0]
          return (
            <section className="card card-body mb-4" key={group.make}>
              <div className="d-flex justify-content-between flex-wrap gap-2">
                <h3>{group.make}</h3>
                <p className="mb-2">
                  {group.models.length} model{group.models.length === 1 ? '' : 's'} · {group.totalStock} cars in stock
                </p>
              </div>
              <p>
                Most stocked: <strong>{mostInMake.model}</strong> ({mostInMake.stock}) ·
                Least stocked: <strong>{leastInMake.model}</strong> ({leastInMake.stock})
              </p>
              <div className="table-responsive">
                <table className="table table-striped align-middle">
                  <thead><tr><th>Model</th><th>Stock</th><th>Orders</th><th>Manage listing(s)</th></tr></thead>
                  <tbody>{group.models.map((model) => (
                    <tr key={`${group.make}-${model.model}`}>
                      <td><strong>{model.model}</strong></td>
                      <td>{model.stock}</td>
                      <td>{model.orderCount}</td>
                      <td>
                        {model.listings.map((car) => (
                          <div className="border rounded p-2 mb-2" key={car.id}>
                            <small className="text-muted d-block mb-2">Listing #{car.id} · Ksh {Number(car.car_cost).toLocaleString()}</small>
                            <form className="d-flex flex-column gap-2" onSubmit={(event) => {
                              event.preventDefault()
                              const form = event.currentTarget
                              updateCarListing(car, form.elements.make.value, form.elements.model.value, form.elements.stock.value)
                            }}>
                              <input name="make" type="text" required maxLength={80} defaultValue={car.make}
                                className="form-control" aria-label={`Manufacturer for ${car.car_name}`} />
                              <input name="model" type="text" required maxLength={100} defaultValue={car.model}
                                className="form-control" aria-label={`Model for ${car.car_name}`} />
                              <input name="stock" type="number" min="0" step="1" defaultValue={car.stock}
                                className="form-control" aria-label={`Stock for ${car.car_name}`} />
                              <div className="d-flex gap-2">
                                <button className="btn btn-sm btn-outline-success">Save listing</button>
                                <button type="button" className="btn btn-sm btn-outline-danger"
                                  onClick={() => deleteCar(car)}>Delete car</button>
                              </div>
                            </form>
                          </div>
                        ))}
                      </td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </section>
          )
        })}
        {sortedBySales[0]?.soldCount > 0 &&
          <p>Best-selling car: <strong>{sortedBySales[0].car_name}</strong> ({sortedBySales[0].soldCount} orders)</p>}
      </section>

      <section className="mb-5">
        <h2>Orders</h2>
        <div className="table-responsive">
          <table className="table table-striped align-middle">
            <thead><tr><th>Car ID</th><th>Buyer ID</th><th>Phone</th><th>M-Pesa code</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{orders.map((order) => (
              <tr key={order.id}>
                <td>{order.car_id}</td><td className="text-break">{order.buyer_id}</td>
                <td>{order.phone}</td><td>{order.mpesa_code}</td>
                <td>Ksh {Number(order.amount).toLocaleString()}</td><td>{order.status}</td>
                <td>{order.status === 'pending' ? <>
                  <button className="btn btn-sm btn-success me-2" onClick={() => updateOrder(order.id, 'confirmed')}>Confirm</button>
                  <button className="btn btn-sm btn-outline-danger" onClick={() => updateOrder(order.id, 'rejected')}>Reject</button>
                </> : '—'}</td>
              </tr>
            ))}</tbody>
          </table>
          {!orders.length && <p>No customer orders yet.</p>}
        </div>
      </section>

      <section className="mb-5">
        <h2>Customer messages</h2>
        <div className="row g-3">
          {messages.map((message) => (
            <article className="col-md-6" key={message.id}>
              <div className="card card-body h-100">
                <h3 className="h5">{message.name}</h3>
                <p className="mb-1"><a href={`mailto:${message.email}`}>{message.email}</a></p>
                {message.phone && <p className="mb-1"><a href={`tel:${message.phone}`}>{message.phone}</a></p>}
                <p className="text-break">{message.message}</p>
                <label className="form-label" htmlFor={`message-status-${message.id}`}>Status</label>
                <select id={`message-status-${message.id}`} className="form-select" value={message.status}
                  onChange={(event) => updateMessage(message.id, event.target.value)}>
                  <option value="new">New</option><option value="read">Read</option><option value="replied">Replied</option>
                </select>
                <small className="text-muted mt-2">{new Date(message.created_at).toLocaleString()}</small>
              </div>
            </article>
          ))}
          {!messages.length && <p>No customer messages yet.</p>}
        </div>
      </section>
    </main>
  )
}

export default AdminDashboard
