import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge';

export default function ProjectCard({ project }) {
  const { id, name, status, location, progress = 0, keywords = [] } = project;

  return (
    <Link to={`/projects/${id}`} className="card card-hover block group">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-display font-semibold text-base -tracking-[0.4px] text-ink truncate group-hover:text-brand-primary transition-colors duration-150">
            {name}
          </h3>
          {location && (
            <p className="text-ink-subtle text-sm mt-0.5 truncate">{location}</p>
          )}
        </div>
        <StatusBadge status={status} />
      </div>

      {keywords.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {keywords.slice(0, 4).map((kw) => (
            <span key={kw} className="text-xs text-ink-tertiary bg-surface-2 rounded-linear-sm px-2 py-0.5">
              {kw}
            </span>
          ))}
          {keywords.length > 4 && (
            <span className="text-xs text-ink-tertiary">+{keywords.length - 4}</span>
          )}
        </div>
      )}

      <div>
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="text-ink-subtle">Progress</span>
          <span className={progress >= 100 ? 'text-brand-success font-medium' : 'text-ink-muted'}>
            {progress}%
          </span>
        </div>
        <div className="h-1.5 bg-surface-2 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              progress >= 100 ? 'bg-brand-success' : 'bg-brand-primary'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </Link>
  );
}
