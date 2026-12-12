import StatusBadge from './StatusBadge';
import { FOOD_TYPE_LABELS, formatWindow, timeLeft } from '../utils/format';

// Shared layout for a donation. Pages pass their own buttons and extra rows
// (contact details, claim info) as children.
export default function DonationCard({ donation, now, showStatus = true, children }) {
  const remaining = donation.status === 'available' || donation.status === 'claimed'
    ? timeLeft(donation.pickupEnd, now)
    : null;

  return (
    <article className="card donation">
      <div className="donation-head">
        <div>
          <h3 className="donation-title">{donation.title}</h3>
          <p className="donation-meta">
            <span className={`food-dot food-${donation.foodType}`} aria-hidden="true" />
            {FOOD_TYPE_LABELS[donation.foodType]} · feeds about {donation.servings}
          </p>
        </div>
        {showStatus && <StatusBadge status={donation.status} />}
      </div>

      {donation.description && <p className="donation-desc">{donation.description}</p>}

      <dl className="donation-facts">
        <div>
          <dt>Pickup</dt>
          <dd>
            {formatWindow(donation.pickupStart, donation.pickupEnd)}
            {remaining && <span className="time-left"> ({remaining})</span>}
          </dd>
        </div>
        <div>
          <dt>Where</dt>
          <dd>{donation.pickupAddress}, {donation.city}</dd>
        </div>
      </dl>

      {children}
    </article>
  );
}
