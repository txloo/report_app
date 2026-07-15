import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { doc, getDoc, getDocs, setDoc, Timestamp, query, collectionGroup } from "firebase/firestore";
import { db } from "../firebase";
import DateRangePicker from "../components/DateRangePicker";
import MediaLightbox from "../components/MediaLightbox";
import { useUpdateInfo } from "../context/UpdateInfoContext";

function formatDate(d) {
  return d?.seconds ? new Date(d.seconds * 1000).toLocaleString() : "";
}

function typeIcon(type) {
  if (type === "video") return "?";
  if (type === "image") return "??";
  return "??";
}

export default function ProjectLinkTelegram() {
  const { id } = useParams();
  const { updates: allUpdates, loading: contextLoading } = useUpdateInfo();
  const [project, setProject] = useState(null);
  const [linkedIds, setLinkedIds] = useState(new Set());
  const [loadingLinked, setLoadingLinked] = useState(true);
  const [error, setError] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [keywords, setKeywords] = useState([]);
  const [keywordInput, setKeywordInput] = useState("");
  const [startDate, setStartDate] = useState(() => new Date(Date.now() - 30 * 86400000));
  const [endDate, setEndDate] = useState(() => new Date());
  const [invertFilter, setInvertFilter] = useState(false);
  const [mediaOnly, setMediaOnly] = useState(false);
  const [lightboxItem, setLightboxItem] = useState(null);
  const [linking, setLinking] = useState(false);

  const loading = contextLoading || loadingLinked;

  const loadLinkedIds = useCallback(async () => {
    try {
      setLoadingLinked(true);
      const linkedSnap = await getDocs(query(collectionGroup(db, "updates")));
      setLinkedIds(new Set(linkedSnap.docs.map(d => d.id)));
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      setLoadingLinked(false);
    }
  }, []);

  useEffect(() => {
    getDoc(doc(db, "projects", id)).then((snap) => {
      if (!snap.exists()) { setError("Project not found"); setLoadingLinked(false); return; }
      const data = snap.data();
      setProject({ id: snap.id, ...data });
      setKeywords(data.keywords || []);
      loadLinkedIds();
    }).catch((err) => { setError(err.message); setLoadingLinked(false); });
  }, [id, loadLinkedIds]);

  const handleDateChange = (start, end) => {
    setStartDate(start);
    setEndDate(end);
    setSelectedIds(new Set());
  };

  const setRange = (days) => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - days);
    start.setHours(0, 0, 0, 0);
    handleDateChange(start, end);
  };

  const addKeyword = () => {
    const kw = keywordInput.trim().toLowerCase();
    if (kw && !keywords.includes(kw)) { setKeywords([...keywords, kw]); setKeywordInput(""); }
  };

  const removeKeyword = (kw) => setKeywords(keywords.filter((k) => k !== kw));

  const filtered = allUpdates.filter((u) => {
    if (linkedIds.has(u.uuid)) return false;
    const createdAt = u.createdAt?.seconds ? new Date(u.createdAt.seconds * 1000) : null;
    if (!createdAt) return false;
    const endOfDay = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate(), 23, 59, 59);
    if (createdAt < startDate || createdAt > endOfDay) return false;
    if (mediaOnly && u.type === "text") return false;

    const text = (u.text || "").toLowerCase();
    if (!keywords.length) return true;
    const match = keywords.some((kw) => text.includes(kw));
    return invertFilter ? !match : match;
  });

  const toggleSelect = (uuid) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(uuid) ? next.delete(uuid) : next.add(uuid);
      return next;
    });
  };

  const selectAll = () => setSelectedIds(new Set(filtered.map((u) => u.uuid)));
  const deselectAll = () => setSelectedIds(new Set());
  const autoMatch = () => {
    const matched = new Set();
    for (const u of filtered) {
      if (!u.text) continue;
      if (keywords.some((kw) => u.text.toLowerCase().includes(kw))) matched.add(u.uuid);
    }
    setSelectedIds(matched);
  };

  const linkSelected = async () => {
    const ids = [...selectedIds];
    if (!ids.length) return;
    setLinking(true);
    try {
      const batch = ids.map((uuid) => {
        const update = allUpdates.find(u => u.uuid === uuid);
        return setDoc(doc(db, "projects", id, "updates", uuid), {
          type: update?.type || null,
          storageUrl: update?.url || null,
          text: update?.text || null,
          createdAt: update?.createdAt || null,
          fileName: update?.fileName || null,
          linkedAt: Timestamp.now(),
        });
      });
      await Promise.all(batch);
      setLinkedIds((prev) => new Set([...prev, ...ids]));
      setSelectedIds(new Set());
    } catch (err) {
      console.error(err);
    } finally {
      setLinking(false);
    }
  };

  if (loading) return <div className="text-center py-12"><p className="text-gray-400">Loading...</p></div>;
  if (error) return <p className="text-red-500 text-center">{error}</p>;

  return (
    <div>
      <div className="flex items-start justify-between mb-6">
        <div>
          <Link to={`/projects/${id}`} className="text-sm text-blue-600 hover:underline no-underline">Back to Project</Link>
          <h1 className="text-2xl font-bold text-gray-900 mt-1">Link Telegram Updates</h1>
          {project && <p className="text-sm text-gray-500 mt-1">{project.name}</p>}
        </div>
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg p-3 mb-6">{error}</div>}

      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Match Words</label>
          <div className="flex gap-2 mb-2">
            <input type="text" value={keywordInput} onChange={(e) => setKeywordInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addKeyword(); } }} placeholder="Add a word to match..." className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            <button type="button" onClick={addKeyword} className="px-3 py-2 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 cursor-pointer">Add</button>
          </div>
          {keywords.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {keywords.map((kw) => (
                <span key={kw} className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-full">
                  {kw}<button type="button" onClick={() => removeKeyword(kw)} className="text-gray-400 hover:text-red-500 cursor-pointer">x</button>
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <DateRangePicker startDate={startDate} endDate={endDate} onStartChange={(d) => handleDateChange(d, endDate)} onEndChange={(d) => handleDateChange(startDate, d)} />
          <div className="flex items-center gap-1">
            <button onClick={() => setRange(0)} className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded hover:bg-gray-200 cursor-pointer">1D</button>
            <button onClick={() => setRange(3)} className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded hover:bg-gray-200 cursor-pointer">3D</button>
            <button onClick={() => setRange(5)} className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded hover:bg-gray-200 cursor-pointer">5D</button>
            <span className="text-gray-300">|</span>
            <button onClick={() => setRange(7)} className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded hover:bg-gray-200 cursor-pointer">W</button>
            <button onClick={() => setRange(30)} className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded hover:bg-gray-200 cursor-pointer">M</button>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <span className="text-sm text-gray-500">{filtered.length} / {allUpdates.length - linkedIds.size}</span>
        {keywords.length > 0 && (
          <>
            <span className="text-gray-300">|</span>
            <button onClick={() => setInvertFilter((v) => !v)} className={`px-3 py-1 text-xs rounded-md cursor-pointer ${invertFilter ? "bg-purple-200 text-purple-800" : "bg-purple-100 text-purple-700"} hover:bg-purple-200`}>
              Invert {invertFilter ? "On" : "Off"}
            </button>
          </>
        )}
        <span className="text-gray-300">|</span>
        <button onClick={() => setMediaOnly(v => !v)} className={`px-3 py-1 text-xs rounded-md cursor-pointer ${mediaOnly ? "bg-orange-200 text-orange-800" : "bg-orange-100 text-orange-700"} hover:bg-orange-200`}>
          Media Only {mediaOnly ? "On" : "Off"}
        </button>
        <span className="text-gray-300">|</span>
        <button onClick={selectAll} className="text-xs text-blue-600 hover:underline cursor-pointer bg-transparent border-none">Select All</button>
        <button onClick={deselectAll} className="text-xs text-blue-600 hover:underline cursor-pointer bg-transparent border-none">Deselect All</button>
        <span className="text-gray-300">|</span>
        <button onClick={autoMatch} disabled={!keywords.length} className="px-3 py-1 text-xs bg-green-100 text-green-700 rounded-md hover:bg-green-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">Auto-match by Words</button>
        <button onClick={linkSelected} disabled={!selectedIds.size || linking} className="px-3 py-1 text-xs bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ml-auto">
          {linking ? "Linking..." : `Link Selected (${selectedIds.size})`}
        </button>
      </div>

      {filtered.length === 0 ? (
        <p className="text-gray-400 text-center py-12">No unlinked Telegram updates found.</p>
      ) : (
        <div className="space-y-2">
          {filtered.map((update) => (
            <div key={update.uuid} onDoubleClick={() => toggleSelect(update.uuid)} className={`flex items-start gap-3 p-3 pb-[17px] bg-white border rounded-lg cursor-pointer hover:bg-gray-50 transition-colors h-36 overflow-hidden ${selectedIds.has(update.uuid) ? "border-blue-400 ring-1 ring-blue-400" : "border-gray-200"}`}>
              <input type="checkbox" checked={selectedIds.has(update.uuid)} onChange={() => toggleSelect(update.uuid)} onClick={(e) => e.stopPropagation()} className="mt-1" />
              {update.type === "text" ? (
                <span className="text-sm flex-shrink-0">{typeIcon(update.type)}</span>
              ) : (
                <div className="w-32 h-32 flex-shrink-0 rounded overflow-hidden bg-gray-100 border border-gray-200 cursor-pointer" onClick={(e) => { e.stopPropagation(); setLightboxItem(update); }}>
                  {update.type === "video" ? (
                    <div className="relative w-full h-full">
                      {update.url ? <video src={update.url} className="w-full h-full object-cover" /> : <div className="flex items-center justify-center h-full text-gray-400 text-xs">...</div>}
                      <div className="absolute inset-0 flex items-center justify-center"><div className="w-5 h-5 bg-black/50 rounded-full flex items-center justify-center"><span className="text-white text-[10px]">?</span></div></div>
                    </div>
                  ) : update.url ? (
                    <img src={update.url} alt="" className="w-full h-full object-cover" />
                  ) : <div className="flex items-center justify-center h-full text-gray-400 text-xs">...</div>}
                </div>
              )}
              <div className="flex-1 min-w-0 flex flex-col">
                {update.type === "text" ? (
                  <p className="text-sm text-gray-900 whitespace-pre-wrap line-clamp-2">{update.text?.replace(/\n/g, " | ")}</p>
                ) : <p className="text-sm text-gray-900 truncate">{update.text || "(no text)"}</p>}
                {update.fileName && <p className="text-xs text-gray-400 truncate mt-0.5">{update.fileName}</p>}
                <p className="text-xs text-gray-400 mt-auto pt-0.5">{formatDate(update.createdAt)}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {lightboxItem && <MediaLightbox item={lightboxItem} onClose={() => setLightboxItem(null)} />}
    </div>
  );
}
