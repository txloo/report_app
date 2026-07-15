import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, updateDoc, Timestamp } from 'firebase/firestore';
import { db } from '../firebase';

export default function ProjectEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    status: 'planned',
    location: '',
    description: '',
    keywords: '',
    budget: '',
    startDate: '',
    endDate: '',
    progress: 0,
  });

  useEffect(() => {
    if (!id) return;
    getDoc(doc(db, 'projects', id)).then((snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setForm({
          name: d.name || '',
          status: d.status || 'planned',
          location: d.location || '',
          description: d.description || '',
          keywords: (d.keywords || []).join(', '),
          budget: d.budget || '',
          startDate: d.startDate?.toDate?.()?.toISOString().split('T')[0] || '',
          endDate: d.endDate?.toDate?.()?.toISOString().split('T')[0] || '',
          progress: d.progress || 0,
        });
      }
      setLoading(false);
    });
  }, [id]);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const setNum = (field) => (e) => setForm((f) => ({ ...f, [field]: parseFloat(e.target.value) || 0 }));

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim() || !id) return;
    setSaving(true);
    try {
      const keywords = form.keywords
        ? form.keywords.split(',').map((k) => k.trim()).filter(Boolean)
        : [];
      await updateDoc(doc(db, 'projects', id), {
        name: form.name.trim(),
        status: form.status,
        location: form.location.trim() || null,
        description: form.description.trim() || null,
        keywords,
        budget: form.budget || null,
        startDate: form.startDate ? Timestamp.fromDate(new Date(form.startDate)) : null,
        endDate: form.endDate ? Timestamp.fromDate(new Date(form.endDate)) : null,
        progress: Math.min(100, Math.max(0, form.progress)),
      });
      navigate(`/projects/${id}`);
    } finally {
      setSaving(false);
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
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="font-display font-semibold text-2xl -tracking-[0.6px] text-ink">Edit Project</h1>
        <p className="text-ink-subtle text-sm mt-1">{form.name}</p>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-5">
        <div>
          <label className="input-label">Name <span className="text-ink-tertiary">*</span></label>
          <input value={form.name} onChange={set('name')} required className="input w-full" />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="input-label">Status</label>
            <select value={form.status} onChange={set('status')} className="input w-full">
              <option value="planned">Planned</option>
              <option value="active">Active</option>
              <option value="on-hold">On Hold</option>
              <option value="completed">Completed</option>
            </select>
          </div>
          <div>
            <label className="input-label">Budget</label>
            <input type="number" value={form.budget} onChange={set('budget')} className="input w-full" />
          </div>
        </div>

        <div>
          <label className="input-label">Location</label>
          <input value={form.location} onChange={set('location')} className="input w-full" />
        </div>

        <div>
          <label className="input-label">Description</label>
          <textarea value={form.description} onChange={set('description')} rows={3} className="input w-full resize-none" />
        </div>

        <div>
          <label className="input-label">Keywords <span className="text-ink-tertiary font-normal">(comma separated)</span></label>
          <input value={form.keywords} onChange={set('keywords')} className="input w-full" />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="input-label">Start Date</label>
            <input type="date" value={form.startDate} onChange={set('startDate')} className="input w-full" />
          </div>
          <div>
            <label className="input-label">End Date</label>
            <input type="date" value={form.endDate} onChange={set('endDate')} className="input w-full" />
          </div>
        </div>

        <div>
          <label className="input-label">Progress (%)</label>
          <div className="flex items-center gap-3">
            <input type="range" min="0" max="100" value={form.progress} onChange={setNum('progress')} className="flex-1 accent-brand-primary" />
            <span className="text-ink-muted text-sm w-8 text-right">{form.progress}%</span>
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button type="submit" disabled={saving || !form.name.trim()} className="btn-primary">
            {saving ? (
              <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Saving...</>
            ) : 'Save Changes'}
          </button>
          <button type="button" onClick={() => navigate(`/projects/${id}`)} className="btn-secondary">Cancel</button>
        </div>
      </form>
    </div>
  );
}
