import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { firstName } from '../../utils/format';
import Avatar from '../ui/Avatar';
import NotificationBell from './NotificationBell';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Phone menu (logged in only). It remembers the page it was opened on, so any
  // navigation closes it without an effect.
  const [openOn, setOpenOn] = useState(null);
  const menuOpen = openOn === location.key;
  const closeMenu = () => setOpenOn(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e) => e.key === 'Escape' && setOpenOn(null);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="container navbar__inner">
        <Link to="/" className="navbar__brand">
          Lena<span>-</span>Dena
        </Link>
        <nav className="navbar__links" aria-label="Main">
          {isAuthenticated ? (
            <>
              {/* Inline on wide screens; a drop-down panel on phones. */}
              <div id="main-menu" className={`navbar__menu ${menuOpen ? 'is-open' : ''}`}>
                <NavLink to="/" end>
                  Browse
                </NavLink>
                <NavLink to="/dashboard">Dashboard</NavLink>
                <NavLink to="/bookings">Bookings</NavLink>
                <NavLink to="/items/new">List an item</NavLink>
                <NavLink to="/profile" className="navbar__user">
                  <Avatar user={user} />
                  {firstName(user.name)}
                </NavLink>
                <button type="button" className="btn btn--outline btn--sm navbar__logout" onClick={handleLogout}>
                  Log out
                </button>
              </div>
              <NotificationBell />
              <button
                type="button"
                className="navbar__toggle"
                aria-expanded={menuOpen}
                aria-controls="main-menu"
                aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                onClick={() => (menuOpen ? closeMenu() : setOpenOn(location.key))}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
                </svg>
              </button>
            </>
          ) : (
            <>
              <NavLink to="/" end>
                Browse
              </NavLink>
              <NavLink to="/login">Log in</NavLink>
              <Link to="/register" className="btn btn--primary btn--sm">
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
