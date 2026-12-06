// components/Navbar.jsx
import { NavLink, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";
import { getCart } from "./cart";

function Navbar() {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [cartCount, setCartCount] = useState(getCart().length);
  const navigate = useNavigate();

  // Supabase is the single source of truth for who is signed in
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;
    setIsAdmin(false);
    if (user) {
      supabase.rpc("is_admin").then(({ data, error }) => {
        if (active && !error) setIsAdmin(Boolean(data));
      });
    }
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    const updateCount = () => setCartCount(getCart().length);
    window.addEventListener("carvista-cart-change", updateCount);
    window.addEventListener("storage", updateCount);
    return () => {
      window.removeEventListener("carvista-cart-change", updateCount);
      window.removeEventListener("storage", updateCount);
    };
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    navigate("/signin");
  };

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-success px-3">
      <NavLink className="navbar-brand text-warning fw-bold" to="/">
        CarVista
      </NavLink>

      {/* Mobile toggle */}
      <button
        className="navbar-toggler"
        type="button"
        data-bs-toggle="collapse"
        data-bs-target="#navbarNav"
      >
        <span className="navbar-toggler-icon"></span>
      </button>

      <div className="collapse navbar-collapse" id="navbarNav">
        <ul className="navbar-nav ms-auto">

          {/* Always visible */}
          <li className="nav-item">
            <NavLink to="/" className="nav-link">
              GetCars
            </NavLink>
          </li>

          <li className="nav-item">
            <NavLink to="/cart" className="nav-link">Cart ({cartCount})</NavLink>
          </li>
          <li className="nav-item">
            <NavLink to="/contact" className="nav-link">Contact</NavLink>
          </li>
          {isAdmin && <li className="nav-item">
            <NavLink to="/admin" className="nav-link">Admin dashboard</NavLink>
          </li>}

          {/* Conditional Rendering */}
          {user ? (
            <>
              <li className="nav-item">
                <span className="nav-link text-warning fw-bold">
                  👋 {user.user_metadata?.username || user.email}
                </span>
              </li>

              <li className="nav-item">
                <button
                  onClick={handleLogout}
                  className="btn btn-sm btn-danger ms-2"
                >
                  Logout
                </button>
              </li>
            </>
          ) : (
            <>
              <li className="nav-item">
                <NavLink to="/signup" className="nav-link">
                  Signup
                </NavLink>
              </li>

              <li className="nav-item">
                <NavLink to="/signin" className="nav-link">
                  Signin
                </NavLink>
              </li>
            </>
          )}

        </ul>
      </div>
    </nav>
  );
}

export default Navbar;
