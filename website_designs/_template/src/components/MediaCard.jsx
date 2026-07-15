import { useState } from 'react';

export default function MediaCard({ item, selected, onSelect, onLightbox }) {
  const [imgError, setImgError] = useState(false);
  const isImage = item.type === 'image' || item.mimeType?.startsWith('image/');
  const isVideo = item.type === 'video' || item.mimeType?.startsWith('video/');
  const hasThumb = item.thumbnailUrl || item.url;

  return (
    <div
      className={`card p-0 overflow-hidden cursor-pointer transition-all duration-150 ${
        selected ? 'ring-1 ring-brand-primary border-brand-primary' : 'card-hover'
      }`}
      onClick={() => onLightbox?.(item)}
    >
      {onSelect && (
        <div
          className="absolute top-2 left-2 z-10"
          onClick={(e) => { e.stopPropagation(); onSelect(item.uuid); }}
        >
          <div
            className={`w-5 h-5 rounded-linear-sm border-2 flex items-center justify-center transition-colors ${
              selected
                ? 'bg-brand-primary border-brand-primary'
                : 'bg-surface-2 border-hairline-strong hover:border-ink-subtle'
            }`}
          >
            {selected && (
              <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
              </svg>
            )}
          </div>
        </div>
      )}

      {isImage && hasThumb && !imgError ? (
        <div className="aspect-video bg-surface-2">
          <img
            src={item.thumbnailUrl || item.url}
            alt={item.fileName || ''}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
            loading="lazy"
          />
        </div>
      ) : isVideo ? (
        <div className="aspect-video bg-surface-2 flex items-center justify-center">
          {hasThumb ? (
            <div className="relative w-full h-full">
              <img
                src={item.thumbnailUrl || item.url}
                alt={item.fileName || ''}
                className="w-full h-full object-cover"
                onError={() => setImgError(true)}
                loading="lazy"
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-10 h-10 rounded-full bg-overlay/60 flex items-center justify-center">
                  <svg className="w-5 h-5 text-ink ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </div>
              </div>
            </div>
          ) : (
            <div className="w-10 h-10 rounded-full bg-surface-3 flex items-center justify-center">
              <svg className="w-5 h-5 text-ink-subtle ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
          )}
        </div>
      ) : (
        <div className="aspect-video bg-surface-2 flex items-center justify-center">
          <svg className="w-8 h-8 text-ink-tertiary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
          </svg>
        </div>
      )}

      <div className="p-3">
        <p className="text-xs text-ink-muted truncate">{item.fileName || 'No name'}</p>
        {item.text && (
          <p className="text-xs text-ink-subtle mt-1 line-clamp-2">{item.text}</p>
        )}
        {item.createdAt && (
          <p className="text-[11px] text-ink-tertiary mt-1">
            {new Date(item.createdAt.seconds * 1000).toLocaleDateString()}
          </p>
        )}
        {item.processing && (
          <div className="flex items-center gap-1.5 mt-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse" />
            <span className="text-[11px] text-yellow-400">Processing</span>
          </div>
        )}
        {item.error && (
          <span className="text-[11px] text-red-400 mt-1 block">{item.error}</span>
        )}
      </div>
    </div>
  );
}
