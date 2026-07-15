export default function StatusBadge({ status }) {
  const styles = {
    planned: 'badge bg-surface-2 text-ink-muted',
    active: 'badge bg-brand-success/15 text-brand-success',
    'on-hold': 'badge bg-yellow-500/15 text-yellow-400',
    completed: 'badge bg-brand-primary/15 text-brand-primary',
  };

  return (
    <span className={styles[status] || styles.planned}>
      {status?.charAt(0).toUpperCase() + status?.slice(1) || 'Unknown'}
    </span>
  );
}
