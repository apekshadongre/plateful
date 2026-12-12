import { Link, NavLink, useNavigate } from 'react-router-dom';
import { homePathFor, useAuth } from '../context/auth';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to={homePathFor(user)} className="brand">
          <span className="brand-mark" aria-hidden="true" />
          Plateful
        </Link>

        {user ? (
          <nav className="nav-links">
            {user.role === 'donor' ? (
              <>
                <NavLink to="/donor" end>My donations</NavLink>
                <NavLink to="/donor/new">Post food</NavLink>
              </>
            ) : (
              <>
                <NavLink to="/ngo" end>Available food</NavLink>
                <NavLink to="/ngo/claims">My pickups</NavLink>
              </>
            )}
            <span className="nav-user" title={user.email}>{user.organization}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
              Log out
            </button>
          </nav>
        ) : (
          <nav className="nav-links">
            <NavLink to="/login">Log in</NavLink>
            <Link to="/register" className="btn btn-primary btn-sm">Sign up</Link>
          </nav>
        )}
      </div>
    </header>
  );
}
