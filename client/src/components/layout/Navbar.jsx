import { Link, NavLink } from 'react-router-dom';

export default function Navbar() {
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
        </nav>
      </div>
    </header>
  );
}
