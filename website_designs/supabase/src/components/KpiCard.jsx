export default function KpiCard({ label, value, icon, color = 'brand-primary' }) {
  return (
    <div className="card">
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-9 h-9 rounded-linear-md bg-${color}/10 flex items-center justify-center`}
             style={{ backgroundColor: color === 'brand-primary' ? 'rgba(94, 106, 210, 0.1)' : color === 'brand-success' ? 'rgba(39, 166, 68, 0.1)' : color === 'yellow-400' ? 'rgba(250, 204, 21, 0.1)' : 'rgba(248, 113, 113, 0.1)' }}>
          <span className={`text-${color}`} style={{ color: `var(--tw-color-${color})` }}>
            {icon}
          </span>
        </div>
      </div>
      <p className="font-display font-semibold text-2xl -tracking-[0.6px] text-ink">{value}</p>
      <p className="text-ink-subtle text-sm mt-0.5">{label}</p>
    </div>
  );
}
