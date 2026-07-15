import { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import { collection, query, where, getDocs, doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import MediaLightbox from "../components/MediaLightbox";
import { jsPDF } from "jspdf";

function formatTime(d) {
  if (!d?.seconds) return "";
  return new Date(d.seconds * 1000).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function MediaThumb({ update, onClick }) {
  return (
    <button onClick={onClick} className="block w-full cursor-pointer bg-transparent border-none p-0 text-left">
      {update.type === "video" ? (
        <div className="relative w-full h-64 rounded overflow-hidden bg-gray-100">
          <video src={update.storageUrl} className="w-full h-full object-cover pointer-events-none" />
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-8 h-8 bg-black/50 rounded-full flex items-center justify-center">
              <span className="text-white text-sm ml-0.5">&#9654;</span>
            </div>
          </div>
        </div>
      ) : (
        <img src={update.storageUrl} alt={update.fileName || ""} className="w-full h-64 rounded object-cover" loading="lazy" />
      )}
      {update.text && <p className="text-sm text-gray-700 mt-2 whitespace-pre-wrap line-clamp-4">{update.text?.replace(/\n/g, " | ")}</p>}
      <p className="text-[10px] text-gray-400 mt-1">{formatTime(update.createdAt)}</p>
    </button>
  );
}

const loadImage = (url) => new Promise((resolve) => {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = url;
});

const fetchImageAsDataUrl = async (url) => {
  try {
    const resp = await fetch(url);
    const blob = await resp.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

export default function ProjectShare() {
  const { token } = useParams();
  const [project, setProject] = useState(null);
  const [updates, setUpdates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lightboxItem, setLightboxItem] = useState(null);
  const [mode, setMode] = useState("full");
  const [generatingPdf, setGeneratingPdf] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        let projectDoc = null;
        let detectedMode = "full";
        let customIds = [];

        const qFull = query(collection(db, "projects"), where("shareToken", "==", token));
        const snapFull = await getDocs(qFull);
        if (!snapFull.empty) {
          projectDoc = snapFull.docs[0];
          detectedMode = "full";
        } else {
          const qCustom = query(collection(db, "projects"), where("shareTokenCustom", "==", token));
          const snapCustom = await getDocs(qCustom);
          if (!snapCustom.empty) {
            projectDoc = snapCustom.docs[0];
            detectedMode = "custom";
            customIds = snapCustom.docs[0].data().customTimelineUpdates || [];
          }
        }

        if (!projectDoc) {
          setError("Invalid or expired link.");
          setLoading(false);
          return;
        }

        setMode(detectedMode);
        setProject({ id: projectDoc.id, ...projectDoc.data() });

        const updatesSnap = await getDocs(collection(db, "projects", projectDoc.id, "updates"));
        let items = updatesSnap.docs
          .map((d) => ({ uuid: d.id, ...d.data() }))
          .sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));

        if (detectedMode === "custom") {
          const idSet = new Set(customIds);
          items = items.filter((u) => idSet.has(u.uuid));
        }

        const enriched = await Promise.all(
          items.map(async (u) => {
            if (u.location) return u;
            try {
              const infoSnap = await getDoc(doc(db, "update_info", u.uuid));
              if (infoSnap.exists()) {
                const loc = infoSnap.data().location;
                if (loc) return { ...u, location: loc };
              }
            } catch {}
            return u;
          })
        );

        setUpdates(enriched);
      } catch (err) {
        setError("Failed to load project.");
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [token]);

  const generatePdf = useCallback(async () => {
    if (!project || !updates.length) return;
    setGeneratingPdf(true);
    try {
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      const pageW = 210;
      const margin = 10;
      const usableW = pageW - margin * 2;
      const colW = (usableW - 14) / 2;
      const colX = [margin, margin + colW + 14];
      const maxYPdf = 270;
      let y = margin;

      doc.setFontSize(22);
      doc.setFont(undefined, "bold");
      doc.text(project.name, margin, y + 6);
      y += 14;
      if (project.location) {
        doc.setFontSize(11);
        doc.setFont(undefined, "normal");
        doc.setTextColor(100, 116, 139);
        doc.text(project.location, margin, y + 4);
        y += 8;
      }
      doc.setTextColor(0, 0, 0);
      y += 4;

      const groupedByDate = updates.reduce((acc, update) => {
        const dateKey = update.createdAt?.seconds
          ? new Date(update.createdAt.seconds * 1000).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })
          : "Unknown";
        if (!acc[dateKey]) acc[dateKey] = [];
        acc[dateKey].push(update);
        return acc;
      }, {});

      let isFirstDate = true;
      for (const [dateKey, items] of Object.entries(groupedByDate)) {
        if (!isFirstDate && y > margin + 14) { doc.addPage(); y = margin; }
        isFirstDate = false;

        doc.setFontSize(14);
        doc.setFont(undefined, "bold");
        doc.text(dateKey, margin, y + 5);
        y += 10;

        const textItems = items.filter((u) => u.type === "text");
        const mediaItems = items.filter((u) => u.type !== "text");

        for (const u of textItems) {
          if (!u.text) continue;
          if (y + 10 > maxYPdf) { doc.addPage(); y = margin; }
          doc.setFontSize(11);
          doc.setFont(undefined, "normal");
          const lines = doc.splitTextToSize(u.text.replace(/\n/g, " | "), usableW);
          if (y + lines.length * 5 + 6 > maxYPdf) { doc.addPage(); y = margin; }
          doc.text(lines, margin, y + 4);
          y += lines.length * 5 + 6;
        }

        for (let i = 0; i < mediaItems.length; i += 2) {
          const pair = mediaItems.slice(i, i + 2);
          const images = await Promise.all(
            pair.map(async (u) => {
              const url = u.thumbnailUrl || u.storageUrl || u.url;
              if (!url) return null;
              const dataUrl = await fetchImageAsDataUrl(url);
              if (!dataUrl) return null;
              const img = await loadImage(dataUrl);
              if (!img) return null;
              return { dataUrl, w: img.naturalWidth, h: img.naturalHeight, update: u };
            })
          );

          const valid = images.filter(Boolean);
          if (!valid.length) continue;

          const maxHeight = valid.reduce((max, im) => {
            const scaledH = (im.h / im.w) * colW;
            return Math.max(max, Math.min(scaledH, 60));
          }, 0);
          const captionLines = valid.map((im) => im.update.location || im.update.text || "");
          const captionHeight = captionLines.reduce((sum, t) => {
            if (!t) return sum;
            const lines = doc.splitTextToSize(t, colW);
            return sum + lines.length * 4 + 4;
          }, 0);
          const needed = maxHeight + captionHeight + 6;

          if (y + needed > maxYPdf) { doc.addPage(); y = margin; }

          const rowY = y;
          let rowBottom = y;

          for (let j = 0; j < valid.length; j++) {
            const im = valid[j];
            const scaledH = Math.min((im.h / im.w) * colW, 60);
            const x = colX[j];

            doc.addImage(im.dataUrl, "JPEG", x, rowY, colW, scaledH);

            const caption = im.update.location || (im.update.text || "").replace(/\n/g, " | ");
            if (caption) {
              doc.setFontSize(8);
              doc.setFont(undefined, "normal");
              const capLines = doc.splitTextToSize(caption, colW);
              doc.text(capLines, x, rowY + scaledH + 4);
              rowBottom = Math.max(rowBottom, rowY + scaledH + 4 + capLines.length * 4);
            } else {
              rowBottom = Math.max(rowBottom, rowY + scaledH + 4);
            }
          }

          y = rowBottom + 4;
        }
      }

      const blob = doc.output("blob");
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank");
    } catch (err) {
      console.error("PDF generation failed:", err);
    } finally {
      setGeneratingPdf(false);
    }
  }, [project, updates]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-400">Loading...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">ConstructTrack</h1>
          <p className="text-gray-500">{error}</p>
        </div>
      </div>
    );
  }

  const groupedByDate = updates.reduce((acc, update) => {
    const dateKey = update.createdAt?.seconds
      ? new Date(update.createdAt.seconds * 1000).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })
      : "Unknown";
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(update);
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-3xl mx-auto px-4 py-6 flex items-start justify-between">
          <div>
            <h1 className="text-sm font-semibold text-blue-600 tracking-wide uppercase">ConstructTrack</h1>
            <h2 className="text-2xl font-bold text-gray-900 mt-1">{project.name}</h2>
            {project.location && <p className="text-sm text-gray-500 mt-1">{project.location}</p>}
          </div>
          {updates.length > 0 && (
            <button
              onClick={generatePdf}
              disabled={generatingPdf}
              className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center gap-2 flex-shrink-0 mt-1"
            >
              {generatingPdf && <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              {generatingPdf ? "Generating..." : "Export PDF"}
            </button>
          )}
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-8">
        {updates.length === 0 ? (
          <p className="text-gray-400 text-center py-12">{mode === "custom" ? "No updates selected for this timeline." : "No updates yet."}</p>
        ) : (
          <div className="relative">
            <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-200" />

            {Object.entries(groupedByDate).map(([dateKey, items]) => (
              <div key={dateKey} className="relative mb-8 last:mb-0">
                <div className="absolute left-4 -translate-x-1/2 w-3 h-3 bg-blue-600 rounded-full border-2 border-white z-10" style={{ top: "0.35rem" }} />

                <div className="ml-12">
                  <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">{dateKey}</div>

                  {(() => {
                    const textItems = items.filter((u) => u.type === "text");
                    const mediaItems = items.filter((u) => u.type !== "text");
                    return (
                      <>
                        {textItems.map((update) => (
                          <div key={update.uuid} className="bg-white border border-gray-200 rounded-lg p-3 mb-3 last:mb-0 hover:shadow-sm transition-shadow">
                            <p className="text-sm text-gray-900 whitespace-pre-wrap line-clamp-4">{update.text?.replace(/\n/g, " | ")}</p>
                            {update.location && <p className="text-xs text-teal-600 mt-2">&#x1f4cd; {update.location}</p>}
                          </div>
                        ))}
                        {Array.from({ length: Math.ceil(mediaItems.length / 2) }, (_, ri) => mediaItems.slice(ri * 2, ri * 2 + 2)).map((pair, ri) => (
                          <div key={ri} className="grid grid-cols-2 gap-3 mb-3">
                            {pair.map((update) => (
                              <div key={update.uuid} className="bg-white border border-gray-200 rounded-lg p-3 last:mb-0 hover:shadow-sm transition-shadow">
                                <MediaThumb update={update} onClick={() => setLightboxItem(update)} />
                                {update.location && <p className="text-xs text-teal-600 mt-2">&#x1f4cd; {update.location}</p>}
                              </div>
                            ))}
                          </div>
                        ))}
                      </>
                    );
                  })()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {lightboxItem && <MediaLightbox item={lightboxItem} onClose={() => setLightboxItem(null)} />}
    </div>
  );
}
