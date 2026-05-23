import { useState } from "react";
import { ref, getDownloadURL } from "firebase/storage";
import { storage } from "../firebase";

function isImage(mime) {
  return mime?.startsWith("image/");
}

export default function FileGallery({ messages, selecting, selectedIds, onToggleSelect }) {
  const [imgUrls, setImgUrls] = useState({});

  if (messages.length === 0) {
    return (
      <div className="empty">
        <h2>No messages yet</h2>
        <p>Send messages, files, or images to the Telegram bot to see them here.</p>
      </div>
    );
  }

  const loadImage = async (msg) => {
    if (imgUrls[msg.id]) return;
    try {
      const url = await getDownloadURL(ref(storage, msg.storagePath));
      setImgUrls((prev) => ({ ...prev, [msg.id]: url }));
    } catch {
      setImgUrls((prev) => ({ ...prev, [msg.id]: msg.fileUrl }));
    }
  };

  return (
    <div className="gallery">
      {messages.map((msg) => {
        const isText = !msg.fileName;
        const hasFile = !!msg.fileName;
        const src = imgUrls[msg.id] || msg.fileUrl;
        const img = isImage(msg.mimeType);

        const order = selectedIds?.indexOf?.(msg.id) ?? -1;
        const checked = order !== -1;
        const selectable = selecting;

        const card = (
          <>
            {selectable && (
              <div
                className={`check-overlay ${checked ? "checked" : ""}`}
                onClick={(e) => { e.preventDefault(); onToggleSelect?.(msg.id); }}
              >
                {checked ? <span className="order-num">{order + 1}</span> : null}
              </div>
            )}
            {isText ? (
              <div className="preview doc">💬</div>
            ) : img ? (
              <img
                className="preview"
                src={src}
                alt={msg.fileName}
                loading="lazy"
                onError={() => loadImage(msg)}
              />
            ) : (
              <div className="preview doc">📄</div>
            )}
            <div className="info">
              {msg.sender && <div className="sender">{msg.sender}</div>}
              {hasFile ? (
                <>
                  <div className="name" title={msg.fileName}>
                    {msg.fileName}
                  </div>
                  <div className="meta">
                    {msg.mimeType} &middot;{" "}
                    {msg.createdAt?.toDate?.().toLocaleString() || "just now"}
                  </div>
                </>
              ) : (
                <>
                  <div className="name">Text message</div>
                  <div className="meta">
                    {msg.createdAt?.toDate?.().toLocaleString() || "just now"}
                  </div>
                </>
              )}
              {msg.text && <div className="caption">{msg.text}</div>}
              {msg.caption && <div className="caption">{msg.caption}</div>}
            </div>
          </>
        );

        if (selecting) {
          return (
            <div
              className={`file-card selectable ${checked ? "selected" : ""}`}
              key={msg.id}
              onClick={() => onToggleSelect?.(msg.id)}
            >
              {card}
            </div>
          );
        }

        return hasFile ? (
          <a
            className="file-card"
            key={msg.id}
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            download={!img ? msg.fileName : undefined}
          >
            {card}
          </a>
        ) : (
          <div className="file-card" key={msg.id}>
            {card}
          </div>
        );
      })}
    </div>
  );
}
