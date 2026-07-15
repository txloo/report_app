import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { collection, query, where, getDocs, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import StatusBadge from '../components/StatusBadge';

export default function ProjectLinkTelegram() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [updates, setUpdates] = useState([]);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [keywords, setKeywords] = useState([]);
  const [invertFilter, setInvertFilter] = useState(false);
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);

  useEffect(() => {
    if (!id) return;
    getDocs(doc(db, 'projects', id)).then((snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setProject({ id: snap.id, ...d });
        setKeywords(d.keywords || []);
      }
    });

    const q = query(
      collection(db, 'update_info'),
      where('projectId', '==', null),
    );
    const unsub = onSnapshot(q, (snap) => {
      setUpdates(snap.docs.map((d) => ({ uuid: d.id, ...d.data() })));
      setLoading(false);
    });
    return unsub;
  }, [id]);

  const matchesKeyword = useCallback((text) => {
    if (!text || keywords.length === 0) return false;
    const lower = text.toLowerCase();
    return keywords.some((kw) => lower.includes(kw.toLowerCase()));
  }, [keywords]);

  const filtered = updates.filter((u) => {
    if (invertFilter) {
      const hasKeyword = matchesKeyword(u.text || u.fileName || '');
      if (!hasKeyword) return false;
    }
    if (startDate || endDate) {
      const date = u.createdAt?.toDate?.() || new Date(0);
      if (startDate && date < startDate) return false;
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        if (date > end) return false;
      }
    }
    return !u.projectId || u.projectId === id;
  });

  function toggleSelect(uuid) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(uuid)) next.delete(uuid);
      else next.add(uuid);
      return next;
    });
  }

  function selectAll() {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((u) => u.uuid)));
    }
  }

  async function linkSelected() {
    for (const uuid of selectedIds) {
      await updateDoc(doc(db, 'update_info', uuid), { projectId: id });
    }
    setSelectedIds(new Set());
  }

  async function unlinkSelected() {
    for (const uuid of selectedIds) {
      await updateDoc(doc(db, 'update_info', uuid), { projectId: null });
    }
    setSelectedIds(new Set());
  }

  async function autoMatch() {
    const toLink = filtered.filter(
      (u) => matchesKeyword(u.text || u.fileName || '') && !u.projectId
    );
    for (const u of toLink) {
      await updateDoc(doc(db, 'update_info', u.uuid), { projectId: id });
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-ink-subtle text-sm">
        <div className="w-4 h-4 border-2 border-hairline-strong border-t-brand-primary rounded-full animate-spin" />
        Loading...
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Link to={`/projects/${id}`} className="btn-ghost p-1.5 -ml-1.5">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
          </svg>
        </Link>
        <div>
          <h1 className="font-display font-semibold text-2xl -tracking-[0.6px] text-ink">Link Telegram Updates</h1>
          <p className="text-ink-subtle text-sm mt-0.5">{project?.name} — {updates.length} unlinked updates available</p>
        </div>
      </div>

      <div className="card mb-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display font-semibold text-base -tracking-[0.4px] text-ink">Filters</h2>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-sm text-ink-muted cursor-pointer">
              <input
                type="checkbox" checked={invertFilter}
                onChange={() => setInvertFilter(!invertFilter)}
                className="rounded-linear-sm bg-surface-2 border-hairline-strong text-brand-primary focus:ring-brand-primary-focus"
              />
              Keyword match only
            </label>
            <button onClick={autoMatch} className="btn-secondary btn-sm">
              Auto-Match
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {keywords.map((kw) => (
            <span key={kw} className="badge-surface">{kw}</span>
          ))}
          {keywords.length === 0 && (
            <span className="text-ink-tertiary text-sm">No keywords set for this project</span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <button onClick={selectAll} className="btn-secondary btn-sm">
            {selectedIds.size === filtered.length ? 'Deselect All' : `Select All (${filtered.length})`}
          </button>
          <span className="text-ink-subtle text-sm">
            {selectedIds.size} selected
          </span>
        </div>
        <div className="flex items-center gap-2">
          {selectedIds.size > 0 && (
            <>
              <button onClick={linkSelected} className="btn-primary btn-sm">
                Link to Project
              </button>
              <button onClick={unlinkSelected} className="btn-secondary btn-sm">
                Unlink
              </button>
            </>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card text-center py-12">
          <svg className="w-10 h-10 text-ink-tertiary mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m9.628 0a4.5 4.5 0 00-1.242-7.244l-4.5-4.5a4.5 4.5 0 00-6.364 6.364L6.1 8.512" />
          </svg>
          <p className="text-ink-muted">No unlinked updates found</p>
          <p className="text-ink-tertiary text-sm mt-1">All Telegram updates have been linked or there are none to match.</p>
        </div>
      ) : (
        <div className="space-y-1">
          {filtered.map((u) => (
            <div
              key={u.uuid}
              className={`flex items-center gap-3 p-3 rounded-linear-md transition-colors cursor-pointer ${
                selectedIds.has(u.uuid) ? 'bg-brand-primary/10 ring-1 ring-brand-primary' : 'hover:bg-surface-2'
              }`}
              onClick={() => toggleSelect(u.uuid)}
            >
              <div
                className={`w-4 h-4 rounded-linear-sm border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                  selectedIds.has(u.uuid)
                    ? 'bg-brand-primary border-brand-primary'
                    : 'border-hairline-strong'
                }`}
              >
                {selectedIds.has(u.uuid) && (
                  <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p className={`text-sm truncate ${selectedIds.has(u.uuid) ? 'text-ink' : 'text-ink-muted'}`}>
                  {u.text || u.fileName || '(no text)'}
                </p>
                <p className="text-ink-tertiary text-xs mt-0.5">
                  {u.type} · {u.createdAt?.toDate?.().toLocaleDateString() || 'No date'}
                  {matchesKeyword(u.text || u.fileName || '') && (
                    <span className="text-brand-primary ml-2">· Keyword match</span>
                  )}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
