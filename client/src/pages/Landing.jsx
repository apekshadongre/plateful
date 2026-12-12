import { Link, Navigate } from 'react-router-dom';
import { homePathFor, useAuth } from '../context/auth';

export default function Landing() {
  const { user } = useAuth();
  if (user) return <Navigate to={homePathFor(user)} replace />;

  return (
    <div className="container landing">
      <section className="hero">
        <h1>Good food left over? Someone nearby can use it tonight.</h1>
        <p className="lead">
          Restaurants, hostel messes and caterers post surplus food with a pickup window.
          Local NGOs see it, claim it and collect it before it goes to waste.
        </p>
        <div className="hero-actions">
          <Link to="/register?role=donor" className="btn btn-primary">I have food to give</Link>
          <Link to="/register?role=ngo" className="btn btn-secondary">We collect food (NGO)</Link>
        </div>
      </section>

      <section className="steps">
        <div className="step">
          <span className="step-num">1</span>
          <h2>Post what's left</h2>
          <p>What it is, roughly how many people it feeds and when it can be picked up.</p>
        </div>
        <div className="step">
          <span className="step-num">2</span>
          <h2>An NGO claims it</h2>
          <p>The first NGO to claim gets it. Nobody turns up for food that's already gone.</p>
        </div>
        <div className="step">
          <span className="step-num">3</span>
          <h2>Pickup and done</h2>
          <p>Both sides get each other's number. Unclaimed posts close on their own when the window ends.</p>
        </div>
      </section>
    </div>
  );
}
