import { useEffect } from "react";

export default function MediaLightbox({ item, onClose }) {
  useEffect(() => {
    function handleKey(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative max-w-4xl max-h-[90vh] bg-white rounded-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-2 right-2 z-10 w-8 h-8 bg-black/50 text-white rounded-full flex items-center justify-center text-lg hover:bg-black/70 cursor-pointer"
        >
          x
        </button>
        {item.type === "text" ? (
          <div className="p-6 bg-white max-w-2xl max-h-[85vh] overflow-y-auto">
            <p className="text-sm text-gray-900 whitespace-pre-wrap">{item.text}</p>
          </div>
        ) : item.type === "video" ? (
          <video controls autoPlay className="max-w-full max-h-[85vh]">
            <source src={item.url || item.storageUrl} />
          </video>
        ) : (
          <img src={item.url || item.storageUrl} alt={item.fileName} className="max-w-full max-h-[85vh]" />
        )}
        <div className="p-3 bg-white">
          <p className="text-sm text-gray-700 truncate">{item.fileName}</p>
        </div>
      </div>
    </div>
  );
}
