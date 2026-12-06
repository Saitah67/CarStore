const CART_KEY = 'carvista-cart'

export function getCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(CART_KEY) || '[]')
    return Array.isArray(saved) ? saved.map(String) : []
  } catch {
    return []
  }
}

function saveCart(ids) {
  localStorage.setItem(CART_KEY, JSON.stringify(ids))
  window.dispatchEvent(new Event('carvista-cart-change'))
}

export function addToCart(id) {
  const ids = getCart()
  const value = String(id)
  if (!ids.includes(value)) saveCart([...ids, value])
}

export function removeFromCart(id) {
  saveCart(getCart().filter((item) => item !== String(id)))
}
