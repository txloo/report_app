import { useState, useEffect } from 'react';
import { collection, query, orderBy, getDocs } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { getStorage, ref, getDownloadURL } from 'firebase/storage';
import { db, functions } from '../firebase';

export default function OcrTextExtraction() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mediaType, setMediaType] = useState('image');
  const [ocrRunning, setOcrRunning] = useState(false);
  const [statusText, setStatusText] = useState('');

  useEffect(() => {
    async function load() {
      const q = query(collection(db, 'update_info'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      setItems(snap.docs.map((d) => ({ uuid: d.id, ...d.data() })));
      setLoading(false);
    }
    load();
  }, []);

  const mediaItems = items.filter((u) => {
    const isImage = u.type === 'image' || u.mimeType?.startsWith('image/');
    const isVideo = u.type === 'video' || u.mimeType?.startsWith('video/');
    return mediaType === 'image' ? isImage : isVideo;
  });

  const noText = mediaItems.filter((u) => !u.text || u.text === 'NA');

  async function runOcr() {
    setOcrRunning(true);
    setStatusText(`Processing ${noText.length} items...`);
    try {
      const fn = httpsCallable(functions, 'ocrBatch');
      const uuids = noText.map((u) => u.uuid);
      for (let i = 0; i < uuids.length; i += 10) {
        const batch = uuids.slice(i, i + 10);
        await fn({ uuids: batch });
        setStatusText(`Processed ${Math.min(i + 10, uuids.length)} / ${uuids.length} items`);
      }
      setStatusText('OCR complete');
    } catch (e) {
      setStatusText(`Error: ${e.message}`);
    } finally {
      setOcrRunning(false);
    }
  }

  async function extractFrame(videoUrl) {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.src = videoUrl;
    await new Promise((resolve, reject) => {
      video.onloadedmetadata = resolve;
      video.onerror = reject;
      video.load();
    });
    video.currentTime = 1;
    await new Promise((resolve) => { video.onseeked = resolve; video.play(); video.pause(); });

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.8);
  }

  async function runOcrOnFrames() {
    setOcrRunning(true);
    setStatusText('Extracting frames from videos...');
    try {
      const fn = httpsCallable(functions, 'ocrBatch');
      let processed = 0;
      for (const item of noText) {
        if (!item.url) continue;
        let dataUrl;
        try {
          dataUrl = await extractFrame(item.url);
        } catch {
          const storage = getStorage();
          const fileRef = ref(storage, item.storagePath);
          const url = await getDownloadURL(fileRef);
          dataUrl = await extractFrame(url);
        }

        const blob = await (await fetch(dataUrl)).blob();
        const { ref: sRef, uploadBytes, getDownloadURL } = await import('firebase/storage');
        const { storage: st } = await import('../firebase');
        const frameRef = sRef(st, `ocr-frames/${item.uuid}_${Date.now()}.jpg`);
        await uploadBytes(frameRef, blob);
        await fn({ uuids: [item.uuid] });

        processed++;
        setStatusText(`Processed ${processed} / ${noText.length} videos`);
      }
      setStatusText('Frame OCR complete');
    } catch (e) {
      setStatusText(`Error: ${e.message}`);
    } finally {
      setOcrRunning(false);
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
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display font-semibold text-2xl -tracking-[0.6px] text-ink">OCR Text Extraction</h1>
          <p className="text-ink-subtle text-sm mt-1">Extract text from images and videos</p>
        </div>
        <div className="flex items-center gap-2">
          {mediaType === 'image' ? (
            <button onClick={runOcr} disabled={ocrRunning || noText.length === 0} className="btn-primary btn-sm">
              {ocrRunning ? 'Processing...' : `Run OCR (${noText.length})`}
            </button>
          ) : (
            <button onClick={runOcrOnFrames} disabled={ocrRunning || noText.length === 0} className="btn-primary btn-sm">
              {ocrRunning ? 'Processing...' : `Extract & OCR (${noText.length})`}
            </button>
          )}
        </div>
      </div>

      {statusText && (
        <div className="card mb-4 flex items-center gap-2 text-sm">
          {ocrRunning && <div className="w-4 h-4 border-2 border-hairline-strong border-t-brand-primary rounded-full animate-spin" />}
          <span className={ocrRunning ? 'text-ink-muted' : 'text-brand-success'}>{statusText}</span>
        </div>
      )}

      <div className="flex items-center gap-2 mb-4">
        <button
          onClick={() => setMediaType('image')}
          className={`btn-sm ${mediaType === 'image' ? 'btn-primary' : 'btn-secondary'}`}
        >
          Images ({items.filter((u) => u.type === 'image' || u.mimeType?.startsWith('image/')).length})
        </button>
        <button
          onClick={() => setMediaType('video')}
          className={`btn-sm ${mediaType === 'video' ? 'btn-primary' : 'btn-secondary'}`}
        >
          Videos ({items.filter((u) => u.type === 'video' || u.mimeType?.startsWith('video/')).length})
        </button>
      </div>

      {mediaItems.length === 0 ? (
        <div className="card text-center py-12">
          <p className="text-ink-muted">No {mediaType === 'image' ? 'images' : 'videos'} found</p>
        </div>
      ) : (
        <div className="space-y-1">
          {mediaItems.map((item) => (
            <div key={item.uuid} className="flex items-center gap-3 p-3 rounded-linear-md hover:bg-surface-2 transition-colors">
              {(item.type === 'image' || item.mimeType?.startsWith('image/')) ? (
                <img
                  src={item.thumbnailUrl || item.url}
                  alt=""
                  className="w-12 h-12 rounded-linear-sm object-cover bg-surface-2 flex-shrink-0"
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              ) : (
                <div className="w-12 h-12 rounded-linear-sm bg-surface-2 flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-ink-tertiary" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm text-ink truncate">{item.fileName || 'Unknown'}</p>
                {item.text && item.text !== 'NA' ? (
                  <p className="text-xs text-ink-muted mt-0.5 line-clamp-2">{item.text}</p>
                ) : (
                  <p className="text-xs text-ink-tertiary mt-0.5">No text detected</p>
                )}
              </div>
              {item.text && item.text !== 'NA' && (
                <span className="badge-success text-[11px]">Text</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
