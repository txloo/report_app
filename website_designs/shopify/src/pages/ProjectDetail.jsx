import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { doc, getDoc, updateDoc, deleteDoc, collection, query, where, getDocs, onSnapshot } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../firebase';
import StatusBadge from '../components/StatusBadge';

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [updates, setUpdates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [progressSaved, setProgressSaved] = useState(true);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const debounceRef = useRef(null);

  useEffect(() => {
    if (!id) return;
    getDoc(doc(db, 'projects', id)).then((snap) => {
      if (snap.exists()) setProject({ id: snap.id, ...snap.data() });
      setLoading(false);
    });

    const q = query(
      collection(db, 'project_updates'),
      where('projectId', '==', id),
    );
    const unsub = onSnapshot(q, (snap) => {
      setUpdates(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return unsub;
  }, [id]);

  function handleProgress(val) {
    const p = Math.min(100, Math.max(0, parseInt(val) || 0));
    setProject((prev) => ({ ...prev, progress: p }));
    setProgressSaved(false);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      if (id) {
        await updateDoc(doc(db, 'projects', id), { progress: p });
        setProgressSaved(true);
      }
    }, 1000);
  }

  async function handleDelete() {
    if (!id) return;
    await deleteDoc(doc(db, 'projects', id));
    navigate('/projects');
  }

  async function handleUpload(e) {
    const file = e.target.files?.[0];
    if (!file || !id) return;
    setUploading(true);
    try {
      const storageRef = ref(storage, `updates/${id}/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      const { addDoc, Timestamp } = await import('firebase/firestore');
      await addDoc(collection(db, 'project_updates'), {
        projectId: id,
        url,
        fileName: file.name,
        mimeType: file.type,
        createdAt: Timestamp.now(),
      });
    } finally {
      setUploading(false);
      e.target.value = '';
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

  if (!project) {
    return (
      <div className="card text-center py-12">
        <p className="text-ink-muted">Project not found</p>
        <Link to="/projects" className="btn-secondary mt-4 inline-flex">Back to Projects</Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Link to="/projects" className="btn-ghost p-1.5 -ml-1.5">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
          </svg>
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="font-display font-semibold text-2xl -tracking-[0.6px] text-ink truncate">{project.name}</h1>
            <StatusBadge status={project.status} />
          </div>
          {project.location && (
            <p className="text-ink-subtle text-sm mt-0.5">{project.location}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Link to={`/projects/${id}/edit`} className="btn-secondary btn-sm">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
            </svg>
            Edit
          </Link>
          <Link to={`/projects/${id}/link-telegram`} className="btn-secondary btn-sm">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m9.628 0a4.5 4.5 0 00-1.242-7.244l-4.5-4.5a4.5 4.5 0 00-6.364 6.364L6.1 8.512" />
            </svg>
            Link Telegram
          </Link>
        </div>
      </div>

      <div className="space-y-4">
        <div className="card">
          <h2 className="font-display font-semibold text-base -tracking-[0.4px] text-ink mb-3">Details</h2>
          <div className="grid grid-cols-2 gap-4 text-sm">
            {project.description && (
              <div className="col-span-2">
                <span className="text-ink-subtle">Description</span>
                <p className="text-ink mt-0.5">{project.description}</p>
              </div>
            )}
            {project.budget && (
              <div>
                <span className="text-ink-subtle">Budget</span>
                <p className="text-ink mt-0.5 font-medium">
                  {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0 }).format(project.budget)}
                </p>
              </div>
            )}
            {project.startDate && (
              <div>
                <span className="text-ink-subtle">Timeline</span>
                <p className="text-ink mt-0.5">
                  {project.startDate?.toDate?.().toLocaleDateString()}
                  {project.endDate ? ` - ${project.endDate.toDate().toLocaleDateString()}` : ' - Present'}
                </p>
              </div>
            )}
            {project.keywords?.length > 0 && (
              <div className="col-span-2">
                <span className="text-ink-subtle">Keywords</span>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {project.keywords.map((kw) => (
                    <span key={kw} className="text-xs text-ink-tertiary bg-surface-2 rounded-linear-sm px-2 py-0.5">{kw}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-semibold text-base -tracking-[0.4px] text-ink">Progress</h2>
            {!progressSaved && (
              <span className="text-xs text-ink-tertiary flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse" />
                Saving...
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range" min="0" max="100" value={project.progress}
              onChange={(e) => handleProgress(e.target.value)}
              className="flex-1 accent-brand-primary"
            />
            <span className="text-ink font-display font-semibold text-lg -tracking-[0.4px] w-10 text-right">
              {project.progress}%
            </span>
          </div>
          <div className="mt-2 h-2 bg-surface-2 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                project.progress >= 100 ? 'bg-brand-success' : 'bg-brand-primary'
              }`}
              style={{ width: `${project.progress}%` }}
            />
          </div>
        </div>

        <div className="card">
          <h2 className="font-display font-semibold text-base -tracking-[0.4px] text-ink mb-3">Upload Media</h2>
          <label className={`flex items-center justify-center gap-2 px-4 py-6 border-2 border-dashed border-hairline rounded-linear-lg cursor-pointer hover:border-hairline-strong hover:bg-surface-2 transition-colors text-sm ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
            <svg className="w-5 h-5 text-ink-subtle" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
            </svg>
            {uploading ? 'Uploading...' : 'Click to upload media'}
            <input type="file" onChange={handleUpload} className="hidden" />
          </label>
        </div>

        {updates.length > 0 && (
          <div className="card">
            <h2 className="font-display font-semibold text-base -tracking-[0.4px] text-ink mb-3">Linked Updates ({updates.length})</h2>
            <div className="space-y-2">
              {updates.map((u) => (
                <div key={u.id} className="flex items-center gap-3 p-3 bg-surface-2 rounded-linear-md text-sm">
                  {u.mimeType?.startsWith('image/') ? (
                    <img src={u.url} alt="" className="w-10 h-10 rounded-linear-sm object-cover bg-surface-3 flex-shrink-0" />
                  ) : (
                    <div className="w-10 h-10 rounded-linear-sm bg-surface-3 flex items-center justify-center flex-shrink-0">
                      <svg className="w-5 h-5 text-ink-tertiary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                      </svg>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-ink truncate">{u.fileName}</p>
                    <p className="text-ink-tertiary text-xs">{u.createdAt?.toDate?.().toLocaleDateString()}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-hairline">
          <button
            onClick={() => setDeleteConfirm(true)}
            className="btn-danger btn-sm"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
            </svg>
            Delete Project
          </button>

          {deleteConfirm && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/60 p-4" onClick={() => setDeleteConfirm(false)}>
              <div className="card max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
                <h3 className="font-display font-semibold text-base -tracking-[0.4px] text-ink mb-2">Delete Project</h3>
                <p className="text-ink-muted text-sm mb-4">Are you sure you want to delete "{project.name}"? This cannot be undone.</p>
                <div className="flex items-center gap-3 justify-end">
                  <button onClick={() => setDeleteConfirm(false)} className="btn-secondary btn-sm">Cancel</button>
                  <button onClick={handleDelete} className="btn-danger btn-sm">Delete</button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
