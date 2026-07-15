import { useEffect } from 'react';

export default function MediaLightbox({ item, onClose }) {
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  if (!item) return null;

  const isImage = item.type === 'image' || item.mimeType?.startsWith('image/');
  const isVideo = item.type === 'video' || item.mimeType?.startsWith('video/');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/80 p-4"
      onClick={onClose}
    >
      <div
        className="relative max-w-5xl max-h-[90vh] w-full bg-surface-1 rounded-linear-xl border border-hairline overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-3 right-3 z-10 btn-ghost p-2 rounded-linear-md bg-surface-2/80"
          aria-label="Close"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {isImage && (
          <img src={item.url} alt={item.fileName || ''} className="w-full h-auto max-h-[85vh] object-contain" />
        )}
        {isVideo && (
          <video src={item.url} controls className="w-full max-h-[85vh]" />
        )}
        {!isImage && !isVideo && item.text && (
          <div className="p-6 text-ink text-sm whitespace-pre-wrap max-h-[80vh] overflow-y-auto">
            {item.text}
          </div>
        )}

        <div className="px-5 py-3 border-t border-hairline flex items-center justify-between text-xs text-ink-subtle">
          <span>{item.fileName || 'Unknown file'}</span>
          {item.createdAt && (
            <span>{new Date(item.createdAt.seconds * 1000).toLocaleString()}</span>
          )}
        </div>
      </div>
    </div>
  );
}
