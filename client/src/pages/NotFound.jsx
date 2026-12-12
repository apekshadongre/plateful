import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container page narrow center">
      <h1>Page not found</h1>
      <p className="muted">The page you were looking for doesn't exist.</p>
      <Link to="/" className="btn btn-secondary">Go home</Link>
    </div>
  );
}
