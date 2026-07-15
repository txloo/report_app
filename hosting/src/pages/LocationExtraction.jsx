import { useState, useEffect, useCallback } from "react";
import { collection, getDocs } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "../firebase";
import MediaLightbox from "../components/MediaLightbox";

function formatDate(d) {
  return d?.seconds ? new Date(d.seconds * 1000).toLocaleString() : "";
}

const mediaTypes = ["all", "image", "video"];

export default function LocationExtraction() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [mediaType, setMediaType] = useState("all");
  const [extractRunning, setExtractRunning] = useState(false);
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
          const hasText = item.text && item.text !== "NA" && item.text.trim().length > 0;
          const noLocation = !item.location;
          if (type === "all") return hasText && noLocation;
          return hasText && noLocation && item.type === type;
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

  const handleExtract = async () => {
    setExtractRunning(true);
    setStatusText("");
    try {
      const fn = httpsCallable(functions, "locationExtractBatch");
      const total = items.length;
      const batchSize = 20;
      let totalProcessed = 0;

      for (let i = 0; i < total; i += batchSize) {
        const batch = items.slice(i, i + batchSize);
        setStatusText(`Extracting locations... ${Math.min(i + batchSize, total)} / ${total}`);
        const result = await fn({ uuids: batch.map((item) => item.uuid) });
        totalProcessed += result.data.processed;
      }

      setStatusText(`Done — extracted ${totalProcessed} location${totalProcessed === 1 ? "" : "s"}`);
      loadItems(mediaType);
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setExtractRunning(false);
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
            {t === "all" ? "All" : t === "image" ? "Images" : "Videos"}
          </button>
        ))}
        {!loading && (
          <span className="text-xs text-gray-400 ml-auto">{items.length} item{items.length === 1 ? "" : "s"}</span>
        )}
      </div>

      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={handleExtract}
          disabled={extractRunning || !items.length}
          className="px-3 py-1.5 bg-teal-500 text-white text-sm rounded-md hover:bg-teal-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
        >
          {extractRunning && <span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />}
          Extract Locations
        </button>
        {statusText && <span className="text-xs text-gray-500">{statusText}</span>}
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg p-3 mb-6">{error}</div>}

      {loading ? (
        <div className="text-center py-20"><p className="text-gray-400 text-lg mb-2">Loading...</p></div>
      ) : items.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-gray-400 text-lg mb-2">No items with text but no location</p>
          <p className="text-gray-400 text-sm">All updates either have no text or already have a location extracted.</p>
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
                    <div className="absolute inset-0 flex items-center justify-center"><div className="w-8 h-8 bg-black/50 rounded-full flex items-center justify-center group-hover:bg-black/70 transition-colors"><span className="text-white text-sm ml-0.5">&#9654;</span></div></div>
                  </>
                ) : item.url ? (
                  <img src={item.url} alt={item.fileName || ""} className="w-full h-full object-cover group-hover:scale-105 transition-transform" loading="lazy" />
                ) : <div className="flex items-center justify-center h-full text-gray-400 text-xs">No URL</div>}
              </button>
              <div className="p-2 border-t border-gray-100">
                {item.text && <p className="text-xs text-gray-600 mb-1 line-clamp-2 whitespace-pre-wrap">{item.text.replace(/\n/g, " | ")}</p>}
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
