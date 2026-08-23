import { useState, useEffect, useCallback } from "react";
import { collection, getDocs, updateDoc, doc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { ref, uploadString, getDownloadURL } from "firebase/storage";
import { db, functions, storage } from "../firebase";
import MediaLightbox from "../components/MediaLightbox";

function formatDate(d) {
  return d?.seconds ? new Date(d.seconds * 1000).toLocaleString() : "";
}

function extractVideoFrame(videoUrl, stepFraction) {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.crossOrigin = "anonymous";
    video.src = videoUrl;
    video.preload = "metadata";
    video.muted = true;
    video.addEventListener("loadedmetadata", () => {
      const seekTime = Math.min(video.duration * (0.1 + stepFraction), Math.max(video.duration - 0.05, 0));
      video.currentTime = seekTime;
    });
    video.addEventListener("seeked", () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext("2d").drawImage(video, 0, 0);
        resolve(canvas.toDataURL("image/jpeg", 0.8).split(",")[1]);
      } catch (e) {
        reject(e);
      }
    });
    video.addEventListener("error", reject);
  });
}

const mediaTypes = ["image", "video"];

function getOcrAttemptCount(text) {
  if (typeof text !== "string") return 0;
  const m = text.match(/^NA:(\d+)$/);
  return m ? parseInt(m[1], 10) : 0;
}

function isNaText(text) {
  return text == null || text === "" || /^NA(:\d+)?$/.test(text);
}

export default function OcrTextExtraction() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [mediaType, setMediaType] = useState("image");
  const [ocrRunning, setOcrRunning] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [lightboxItem, setLightboxItem] = useState(null);

  const loadItems = useCallback(async (type) => {
    setLoading(true);
    setError(null);
    try {
      const snap = await getDocs(collection(db, "update_info"));
      const items = snap.docs
        .map((d) => ({ uuid: d.id, ...d.data() }))
        .filter((item) => {
          const isTargetMedia = item.type === type || item.mimeType?.startsWith(`${type}/`);
          const isEmptyText = isNaText(item.text);
          return isTargetMedia && isEmptyText;
        })
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setItems(items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItems(mediaType);
  }, [mediaType, loadItems]);

  const handleOcr = async () => {
    setOcrRunning(true);
    setStatusText("");
    try {
      const fn = httpsCallable(functions, "ocrBatch");
      if (mediaType === "video") {
        setStatusText("Extracting frames...");
        const uuidsWithThumbnails = [];
        for (let i = 0; i < items.length; i++) {
          setStatusText(`Extracting frames... ${i + 1} / ${items.length}`);
          const item = items[i];
          try {
            const base64 = await extractVideoFrame(item.url, getOcrAttemptCount(item.text) * 0.1);
            const thumbRef = ref(storage, `thumbnails/${item.uuid}.jpg`);
            await uploadString(thumbRef, base64, "base64");
            const thumbUrl = await getDownloadURL(thumbRef);
            await updateDoc(doc(db, "update_info", item.uuid), { thumbnailStoragePath: thumbRef.fullPath, thumbnailUrl: thumbUrl });
            uuidsWithThumbnails.push(item.uuid);
          } catch (e) {
            console.error("Frame extraction failed:", e);
          }
        }
        if (uuidsWithThumbnails.length) {
          setStatusText("Running OCR...");
          await fn({ uuids: uuidsWithThumbnails });
        }
      } else {
        setStatusText("Running OCR...");
        await fn({ uuids: items.map((i) => i.uuid) });
      }
      setStatusText("");
      loadItems(mediaType);
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setOcrRunning(false);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-2 mb-6">
        {mediaTypes.map((t) => (
          <button
            key={t}
            onClick={() => setMediaType(t)}
            className={`px-3 py-1.5 text-sm rounded-md cursor-pointer ${
              mediaType === t ? "bg-blue-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
          {t === "image" ? "Images" : "Videos"}
          </button>
        ))}
        {!loading && (
          <span className="text-xs text-gray-400 ml-auto">{items.length} item{items.length === 1 ? "" : "s"}</span>
        )}
      </div>

      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={handleOcr}
          disabled={ocrRunning || !items.length}
          className="px-3 py-1.5 bg-blue-500 text-white text-sm rounded-md hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
        >
          {ocrRunning && <span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
          {mediaType === "video" ? "Extract Frames & OCR" : "OCR All"}
        </button>
        {statusText && <span className="text-xs text-gray-500">{statusText}</span>}
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg p-3 mb-6">{error}</div>}

      {loading ? (
        <div className="text-center py-20"><p className="text-gray-400 text-lg mb-2">Loading...</p></div>
      ) : items.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-gray-400 text-lg mb-2">No {mediaType}s with empty text</p>
        </div>
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(224px, 1fr))" }}>
          {items.map((item) => (
            <div key={item.uuid} className="bg-white border border-gray-200 rounded-lg overflow-hidden hover:shadow-md transition-shadow">
              <button onClick={() => setLightboxItem(item)} className="block w-full aspect-video bg-gray-100 overflow-hidden cursor-pointer relative group">
                {item.type === "video" ? (
                  <>
                    {item.thumbnailUrl ? (
                      <img src={item.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                    ) : item.url ? (
                      <video src={item.url} className="w-full h-full object-cover" />
                    ) : <div className="flex items-center justify-center h-full text-gray-400 text-xs">No URL</div>}
                    <div className="absolute inset-0 flex items-center justify-center"><div className="w-8 h-8 bg-black/50 rounded-full flex items-center justify-center group-hover:bg-black/70 transition-colors"><span className="text-white text-sm">?</span></div></div>
                  </>
                ) : item.url ? (
                  <img src={item.url} alt={item.fileName || ""} className="w-full h-full object-cover group-hover:scale-105 transition-transform" loading="lazy" />
                ) : <div className="flex items-center justify-center h-full text-gray-400 text-xs">No URL</div>}
              </button>
              <div className="p-2 border-t border-gray-100">
                {item.fileName && <p className="text-[10px] text-gray-500 truncate mb-1">{item.fileName}</p>}
                <span className="text-[10px] text-gray-400">{formatDate(item.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {lightboxItem && <MediaLightbox item={lightboxItem} onClose={() => setLightboxItem(null)} />}
    </div>
  );
}
