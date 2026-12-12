import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { donationApi, getErrorMessage } from '../api/client';
import DonationCard from '../components/DonationCard';
import Notice from '../components/Notice';
import useNow from '../utils/useNow';

export default function NgoClaims() {
  const now = useNow();
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(
    () =>
      donationApi
        .mine()
        .then(setDonations)
        .catch((err) => setError(getErrorMessage(err)))
        .finally(() => setLoading(false)),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

  const handleRelease = async (donation) => {
    if (!window.confirm(`Release "${donation.title}"? It goes back to the feed for other NGOs.`)) return;
    setBusyId(donation._id);
    setError('');
    setMessage('');
    try {
      await donationApi.release(donation._id);
      setDonations((list) => list.filter((d) => d._id !== donation._id));
      setMessage('Released. Other NGOs can claim it now.');
    } catch (err) {
      setError(getErrorMessage(err));
      load();
    } finally {
      setBusyId(null);
    }
  };

  const upcoming = donations.filter((d) => d.status === 'claimed');
  const past = donations.filter((d) => d.status !== 'claimed');

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <h1>My pickups</h1>
          <p className="muted">Food your NGO has claimed. The donor marks it picked up once you collect it.</p>
        </div>
        <Link to="/ngo" className="btn btn-secondary">Find food</Link>
      </div>

      <Notice type="success" onClose={() => setMessage('')}>{message}</Notice>
      <Notice onClose={() => setError('')}>{error}</Notice>

      {loading ? (
        <p className="muted">Loading...</p>
      ) : donations.length === 0 ? (
        <div className="empty">
          <p>You haven't claimed anything yet.</p>
          <Link to="/ngo" className="btn btn-secondary">See available food</Link>
        </div>
      ) : (
        <>
          <h2 className="section-title">To collect ({upcoming.length})</h2>
          {upcoming.length === 0 ? (
            <p className="muted">Nothing waiting for pickup.</p>
          ) : (
            <div className="grid">
              {upcoming.map((d) => (
                <DonationCard key={d._id} donation={d} now={now}>
                  <div className="contact">
                    <p className="contact-title">{d.donor?.organization}</p>
                    <p>{d.donor?.name} · <a href={`tel:${d.donor?.phone}`}>{d.donor?.phone}</a></p>
                  </div>
                  <div className="card-actions">
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      disabled={busyId === d._id}
                      onClick={() => handleRelease(d)}
                    >
                      Can't make it, release
                    </button>
                  </div>
                </DonationCard>
              ))}
            </div>
          )}

          {past.length > 0 && (
            <>
              <h2 className="section-title">History</h2>
              <div className="grid">
                {past.map((d) => (
                  <DonationCard key={d._id} donation={d} now={now}>
                    <p className="posted-by">From {d.donor?.organization}</p>
                  </DonationCard>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
