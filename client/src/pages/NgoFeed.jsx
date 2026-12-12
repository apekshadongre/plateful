import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { donationApi, getErrorMessage } from '../api/client';
import { useAuth } from '../context/auth';
import DonationCard from '../components/DonationCard';
import Notice from '../components/Notice';
import useNow from '../utils/useNow';

const REFRESH_MS = 20000;

export default function NgoFeed() {
  const { user } = useAuth();
  const now = useNow();
  const [filters, setFilters] = useState({ city: user?.city || '', foodType: '' });
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [claimed, setClaimed] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    const params = {};
    if (filters.city.trim()) params.city = filters.city.trim();
    if (filters.foodType) params.foodType = filters.foodType;
    return donationApi
      .available(params)
      .then(setDonations)
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => {
    // Small delay so typing a city doesn't fire a request per keystroke.
    const timeout = setTimeout(load, 300);
    const interval = setInterval(load, REFRESH_MS);
    return () => {
      clearTimeout(timeout);
      clearInterval(interval);
    };
  }, [load]);

  const handleClaim = async (donation) => {
    setBusyId(donation._id);
    setError('');
    setClaimed(null);
    const removeFromFeed = () => setDonations((list) => list.filter((d) => d._id !== donation._id));
    try {
      const result = await donationApi.claim(donation._id);
      setClaimed(result);
      removeFromFeed();
    } catch (err) {
      setError(getErrorMessage(err));
      // 409/410/404 mean the post is gone for us (another NGO won, or it expired).
      // On a network error, keep the card so they can try again.
      if ([404, 409, 410].includes(err.response?.status)) removeFromFeed();
    } finally {
      setBusyId(null);
    }
  };

  // Hide posts whose window ended since the last refresh.
  const visible = donations.filter((d) => new Date(d.pickupEnd).getTime() > now);

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <h1>Available food</h1>
          <p className="muted">Posts close when their pickup window ends. The list refreshes on its own.</p>
        </div>
      </div>

      <div className="filters">
        <label>
          City
          <input
            value={filters.city}
            onChange={(e) => setFilters({ ...filters, city: e.target.value })}
            placeholder="Any city"
          />
        </label>
        <label>
          Food type
          <select value={filters.foodType} onChange={(e) => setFilters({ ...filters, foodType: e.target.value })}>
            <option value="">Any</option>
            <option value="veg">Veg</option>
            <option value="non-veg">Non-veg</option>
            <option value="mixed">Veg and non-veg</option>
          </select>
        </label>
      </div>

      {claimed && (
        <Notice type="success" onClose={() => setClaimed(null)}>
          "{claimed.title}" is yours. Call {claimed.donor?.organization} on{' '}
          <a href={`tel:${claimed.donor?.phone}`}>{claimed.donor?.phone}</a> to confirm pickup.{' '}
          <Link to="/ngo/claims">See my pickups</Link>
        </Notice>
      )}
      <Notice onClose={() => setError('')}>{error}</Notice>

      {loading && donations.length === 0 ? (
        <p className="muted">Looking for food near you...</p>
      ) : visible.length === 0 ? (
        <div className="empty">
          <p>No open donations{filters.city.trim() ? ` in ${filters.city.trim()}` : ''} right now.</p>
          <p className="muted">New posts show up here automatically.</p>
        </div>
      ) : (
        <div className="grid">
          {visible.map((d) => (
            <DonationCard key={d._id} donation={d} now={now} showStatus={false}>
              <p className="posted-by">Posted by {d.donor?.organization}</p>
              <div className="card-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={busyId === d._id}
                  onClick={() => handleClaim(d)}
                >
                  {busyId === d._id ? 'Claiming...' : 'Claim this'}
                </button>
              </div>
            </DonationCard>
          ))}
        </div>
      )}
    </div>
  );
}
