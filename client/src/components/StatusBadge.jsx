const LABELS = {
  available: 'Open',
  claimed: 'Claimed',
  picked_up: 'Picked up',
  expired: 'Expired',
  cancelled: 'Cancelled',
};

export default function StatusBadge({ status }) {
  return <span className={`badge badge-${status}`}>{LABELS[status] || status}</span>;
}
