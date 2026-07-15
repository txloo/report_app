import { useState, useEffect } from 'react';
import { collection, query, onSnapshot, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import ProjectCard from '../components/ProjectCard';

export default function Dashboard() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'projects'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setProjects(list);
      setLoading(false);
    });
    return unsub;
  }, []);

  const total = projects.length;
  const active = projects.filter((p) => p.status === 'active').length;
  const planned = projects.filter((p) => p.status === 'planned').length;
  const completed = projects.filter((p) => p.status === 'completed').length;

  const kpis = [
    { label: 'Total Projects', value: total, color: 'text-ink' },
    { label: 'Active', value: active, color: 'text-brand-success' },
    { label: 'Planned', value: planned, color: 'text-ink-muted' },
    { label: 'Completed', value: completed, color: 'text-brand-primary' },
  ];

  return (
    <div>
      <div className="mb-8">
        <h1 className="font-display font-semibold text-3xl -tracking-[0.8px] text-ink">Dashboard</h1>
        <p className="text-ink-subtle text-sm mt-1">Overview of all construction projects</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {kpis.map((kpi, i) => (
          <div key={i} className="card">
            <p className="font-display font-semibold text-2xl -tracking-[0.6px] text-ink">{kpi.value}</p>
            <p className="text-ink-subtle text-sm mt-0.5">{kpi.label}</p>
          </div>
        ))}
      </div>

      {/* Donut Chart + Status Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-8">
        <div className="card lg:col-span-1">
          <h2 className="font-display font-semibold text-base -tracking-[0.4px] text-ink mb-4">Project Status</h2>
          {total > 0 ? (
            <div className="flex items-center gap-6">
              <div className="relative w-28 h-28 flex-shrink-0">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                  {[
                    { pct: active / total * 100, color: '#27a644', offset: 0 },
                    { pct: planned / total * 100, color: '#d0d6e0', offset: active / total * 100 },
                    { pct: (total - active - planned - completed) / total * 100, color: '#62666d', offset: (active + planned) / total * 100 },
                    { pct: completed / total * 100, color: '#5e6ad2', offset: (total - completed) / total * 100 },
                  ].filter(s => s.pct > 0).map((seg, i) => {
                    const circumference = 2 * Math.PI * 15;
                    const dash = seg.pct / 100 * circumference;
                    const offset = seg.offset / 100 * circumference;
                    return (
                      <circle
                        key={i}
                        cx="18" cy="18" r="15"
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="3"
                        strokeDasharray={`${dash} ${circumference - dash}`}
                        strokeDashoffset={-offset}
                        strokeLinecap="round"
                      />
                    );
                  })}
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="font-display font-semibold text-lg -tracking-[0.4px] text-ink">{total}</span>
                </div>
              </div>
              <div className="space-y-2 text-xs">
                {[
                  { label: 'Active', count: active, color: 'bg-brand-success' },
                  { label: 'Planned', count: planned, color: 'bg-ink-muted' },
                  { label: 'On Hold', count: total - active - planned - completed, color: 'bg-ink-tertiary' },
                  { label: 'Completed', count: completed, color: 'bg-brand-primary' },
                ].map((s, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${s.color}`} />
                    <span className="text-ink-subtle">{s.label}</span>
                    <span className="text-ink-muted ml-auto">{s.count}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-ink-tertiary text-sm">No projects yet</p>
          )}
        </div>

        <div className="card lg:col-span-2">
          <h2 className="font-display font-semibold text-base -tracking-[0.4px] text-ink mb-4">Recent Projects</h2>
          {loading ? (
            <div className="flex items-center gap-2 text-ink-subtle text-sm">
              <div className="w-4 h-4 border-2 border-hairline-strong border-t-brand-primary rounded-full animate-spin" />
              Loading...
            </div>
          ) : projects.length === 0 ? (
            <p className="text-ink-tertiary text-sm">No projects yet. Create your first project.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {projects.slice(0, 6).map((p) => (
                <ProjectCard key={p.id} project={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
