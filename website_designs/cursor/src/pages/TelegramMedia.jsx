import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../firebase';
import MediaCard from '../components/MediaCard';
import MediaLightbox from '../components/MediaLightbox';
import DateRangePicker from '../components/DateRangePicker';

export default function TelegramMedia() {
  const [updates, setUpdates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [columns, setColumns] = useState(4);
  const [lightboxItem, setLightboxItem] = useState(null);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'update_info'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setUpdates(snap.docs.map((d) => ({ uuid: d.id, ...d.data() })));
      setLoading(false);
    });
    return unsub;
  }, []);

  const filtered = updates.filter((u) => {
    if (startDate || endDate) {
      const date = u.createdAt?.toDate?.() || new Date(0);
      if (startDate && date < startDate) return false;
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        if (date > end) return false;
      }
    }
    return true;
  });

  const hasMedia = filtered.filter(
    (u) => u.type === 'image' || u.type === 'video' || u.mimeType?.startsWith('image/') || u.mimeType?.startsWith('video/')
  );

  async function retryFailed() {
    setRetrying(true);
    try {
      const failed = updates.filter(
        (u) => u.fileId && (u.error || (u.processing === false && !u.storagePath))
      );
      if (failed.length === 0) { setRetrying(false); return; }
      const fn = httpsCallable(functions, 'retryProcessing');
      await fn({ items: failed.map((u) => ({
        uuid: u.uuid, fileId: u.fileId, mimeType: u.mimeType, fileName: u.fileName, type: u.type,
      })) });
    } finally {
      setRetrying(false);
    }
  }

  const failed = updates.filter((u) => u.fileId && (u.error || (u.processing === false && !u.storagePath)));

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display font-semibold text-2xl -tracking-[0.6px] text-ink">Telegram Media</h1>
          <p className="text-ink-subtle text-sm mt-1">{hasMedia.length} media items</p>
        </div>
        <div className="flex items-center gap-2">
          {failed.length > 0 && (
            <button onClick={retryFailed} disabled={retrying} className="btn-secondary btn-sm">
              {retrying ? 'Retrying...' : `Retry (${failed.length})`}
            </button>
          )}
          <div className="flex items-center bg-surface-1 border border-hairline rounded-linear-md p-0.5">
            {[2, 3, 4].map((n) => (
              <button
                key={n}
                onClick={() => setColumns(n)}
                className={`px-2 py-1 text-xs rounded-linear-sm transition-colors ${
                  columns === n ? 'bg-surface-2 text-ink' : 'text-ink-subtle hover:text-ink'
                }`}
              >
                {n} col
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-4 max-w-xs">
        <DateRangePicker
          startDate={startDate}
          endDate={endDate}
          onChange={(s, e) => { setStartDate(s); setEndDate(e); }}
        />
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-ink-subtle text-sm">
          <div className="w-4 h-4 border-2 border-hairline-strong border-t-brand-primary rounded-full animate-spin" />
          Loading...
        </div>
      ) : hasMedia.length === 0 ? (
        <div className="card text-center py-12">
          <svg className="w-12 h-12 text-ink-tertiary mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.41a2.25 2.25 0 013.182 0l2.909 2.91m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
          </svg>
          <p className="text-ink-muted">No media available</p>
          <p className="text-ink-tertiary text-sm mt-1">Telegram updates with images or videos will appear here.</p>
        </div>
      ) : (
        <div
          className="grid gap-4"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {hasMedia.map((item) => (
            <MediaCard
              key={item.uuid}
              item={item}
              onLightbox={setLightboxItem}
            />
          ))}
        </div>
      )}

      {lightboxItem && (
        <MediaLightbox item={lightboxItem} onClose={() => setLightboxItem(null)} />
      )}
    </div>
  );
}
