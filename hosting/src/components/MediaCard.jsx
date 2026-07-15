import { useState, useRef } from "react";
import { ref, getDownloadURL } from "firebase/storage";
import { storage } from "../firebase";

export default function MediaCard({ update, onSelect, selectMode, checked, onToggle, onLongPress }) {
  const [imgUrl, setImgUrl] = useState(null);
  const longPressRef = useRef(null);

  const loadImage = async () => {
    if (imgUrl) return;
    try {
      const url = await getDownloadURL(ref(storage, update.storagePath));
      setImgUrl(url);
    } catch {
      setImgUrl(update.url);
    }
  };

  const formatDate = (d) => {
    if (!d) return "";
    const date = d.seconds ? new Date(d.seconds * 1000) : d.toDate?.();
    return date?.toLocaleString() || "";
  };

  const card = (
    <div className={`flex gap-3 bg-white border rounded-lg p-3 cursor-pointer select-none transition-colors ${
      selectMode && checked ? "border-blue-400 ring-1 ring-blue-400" : "border-gray-200 hover:bg-gray-50"
    }`}>
      <div className="flex-1 min-w-0 flex flex-col">
        {update.type === "text" ? (
          <p className="text-sm text-gray-900 whitespace-pre-wrap line-clamp-5">{update.text}</p>
        ) : (
          <div className="group relative block w-full max-w-xs max-h-32 aspect-video overflow-hidden rounded border border-gray-200 bg-gray-100">
            {update.type === "video" ? (
              <div className="relative w-full h-full">
                {update.url ? (
                  <video src={update.url} className="w-full h-full object-cover" />
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-400 text-xs">Processing</div>
                )}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-8 h-8 bg-black/50 rounded-full flex items-center justify-center">
                    <span className="text-white text-sm">?</span>
                  </div>
                </div>
              </div>
            ) : update.url ? (
              <img
                src={imgUrl || update.url}
                alt={update.fileName || ""}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                loading="lazy"
              />
            ) : (
              <div className="flex items-center justify-center h-full text-gray-400 text-xs">Processing</div>
            )}
            {update.fileName && (
              <p className="text-xs text-gray-400 mt-1 truncate">{update.fileName}</p>
            )}
            <p className="text-xs text-gray-400 mt-auto pt-1">{formatDate(update.createdAt)}</p>
          </div>
        )}
      </div>
      {selectMode && (
        <div
          className="flex-shrink-0 flex items-center cursor-pointer"
          onClick={(e) => { e.stopPropagation(); onToggle?.(update.uuid); }}
        >
          <input type="checkbox" checked={checked} readOnly className="w-5 h-5 accent-blue-600 pointer-events-none" />
        </div>
      )}
      {!selectMode && (
        <button
          onClick={(e) => { e.stopPropagation(); onSelect?.(update); }}
          className="flex-shrink-0 mt-0.5 cursor-pointer bg-transparent border-none p-0"
        >
          <span className="text-gray-400 text-lg">
            {update.type === "text" ? "?" : update.type === "video" ? "?" : "??"}
          </span>
        </button>
      )}
    </div>
  );

  return card;
}
