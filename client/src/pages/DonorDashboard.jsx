import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { donationApi, getErrorMessage } from '../api/client';
import DonationCard from '../components/DonationCard';
import Notice from '../components/Notice';
import useNow from '../utils/useNow';
import { formatDateTime } from '../utils/format';

const TABS = [
  { key: 'all', label: 'All', match: () => true },
  { key: 'open', label: 'Open', match: (d) => d.status === 'available' },
  { key: 'claimed', label: 'Claimed', match: (d) => d.status === 'claimed' },
  { key: 'done', label: 'Picked up', match: (d) => d.status === 'picked_up' },
  { key: 'closed', label: 'Expired or cancelled', match: (d) => d.status === 'expired' || d.status === 'cancelled' },
];

export default function DonorDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const now = useNow();
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState(location.state?.message || '');
  const [tab, setTab] = useState('all');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(
    () =>
      donationApi
        .mine()
        .then((data) => {
          setDonations(data);
          setError('');
        })
        .catch((err) => setError(getErrorMessage(err)))
        .finally(() => setLoading(false)),
    []
  );

  // The success message arrives through router state; clear it so a refresh doesn't repeat it.
  useEffect(() => {
    if (location.state?.message) navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

  useEffect(() => {
    load();
    // Pick up claims made by NGOs while this page is open.
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, [load]);

  const stats = useMemo(() => ({
    open: donations.filter((d) => d.status === 'available').length,
    claimed: donations.filter((d) => d.status === 'claimed').length,
    meals: donations.filter((d) => d.status === 'picked_up').reduce((sum, d) => sum + d.servings, 0),
  }), [donations]);

  const visible = donations.filter(TABS.find((t) => t.key === tab).match);

  const runAction = async (id, action, successText) => {
    setBusyId(id);
    setMessage('');
    setError('');
    try {
      const updated = await action(id);
      setDonations((list) => list.map((d) => (d._id === id ? { ...d, ...updated } : d)));
      setMessage(successText);
    } catch (err) {
      setError(getErrorMessage(err));
      load();
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = (donation) => {
    if (!window.confirm(`Cancel "${donation.title}"? NGOs will no longer see it.`)) return;
    runAction(donation._id, donationApi.cancel, 'Donation cancelled.');
  };

  const handlePickedUp = (donation) => {
    runAction(donation._id, donationApi.pickedUp, `Marked "${donation.title}" as picked up. Thank you!`);
  };

  return (
    <div className="container page">
      <div className="page-head">
        <div>
          <h1>My donations</h1>
          <p className="muted">Everything you've posted, newest first.</p>
        </div>
        <Link to="/donor/new" className="btn btn-primary">Post food</Link>
      </div>

      <div className="stats">
        <div className="stat"><span className="stat-value">{stats.open}</span><span className="stat-label">Waiting for an NGO</span></div>
        <div className="stat"><span className="stat-value">{stats.claimed}</span><span className="stat-label">Awaiting pickup</span></div>
        <div className="stat"><span className="stat-value">{stats.meals}</span><span className="stat-label">Meals handed over</span></div>
      </div>

      <Notice type="success" onClose={() => setMessage('')}>{message}</Notice>
      <Notice onClose={() => setError('')}>{error}</Notice>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className={`tab${tab === t.key ? ' active' : ''}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="muted">Loading your donations...</p>
      ) : visible.length === 0 ? (
        <div className="empty">
          {donations.length === 0 ? (
            <>
              <p>You haven't posted anything yet.</p>
              <Link to="/donor/new" className="btn btn-secondary">Post your first donation</Link>
            </>
          ) : (
            <p>Nothing in this list.</p>
          )}
        </div>
      ) : (
        <div className="grid">
          {visible.map((d) => (
            <DonationCard key={d._id} donation={d} now={now}>
              {d.claimedBy && d.claimedBy.organization && (
                <div className="contact">
                  <p className="contact-title">
                    Claimed by {d.claimedBy.organization}
                    {d.claimedAt && <span className="muted"> · {formatDateTime(d.claimedAt)}</span>}
                  </p>
                  <p>
                    {d.claimedBy.name} · <a href={`tel:${d.claimedBy.phone}`}>{d.claimedBy.phone}</a>
                  </p>
                </div>
              )}
              {(d.status === 'available' || d.status === 'claimed') && (
                <div className="card-actions">
                  {d.status === 'claimed' && (
                    <button type="button" className="btn btn-primary btn-sm" disabled={busyId === d._id} onClick={() => handlePickedUp(d)}>
                      Mark as picked up
                    </button>
                  )}
                  {d.status === 'available' && (
                    <button type="button" className="btn btn-danger-ghost btn-sm" disabled={busyId === d._id} onClick={() => handleCancel(d)}>
                      Cancel
                    </button>
                  )}
                </div>
              )}
            </DonationCard>
          ))}
        </div>
      )}
    </div>
  );
}
