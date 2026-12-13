import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import NotificationBell from './NotificationBell';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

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
        <nav className="navbar__links">
          <NavLink to="/" end>
            Browse
          </NavLink>
          {isAuthenticated ? (
            <>
              <NavLink to="/dashboard">Dashboard</NavLink>
              <NavLink to="/bookings">Bookings</NavLink>
              <NavLink to="/items/new">List an item</NavLink>
              <NotificationBell />
              <NavLink to="/profile" className="navbar__user">
                <span className="avatar avatar--sm">
                  {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : user.name.charAt(0).toUpperCase()}
                </span>
                {user.name.split(' ')[0]}
              </NavLink>
              <button type="button" className="btn btn--outline btn--sm" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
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
