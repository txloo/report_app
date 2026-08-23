import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { doc, getDoc, addDoc, deleteDoc, updateDoc, collection, getDocs, query, where, Timestamp } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { db, storage } from "../firebase";
import StatusBadge from "../components/StatusBadge";
import DateRangePicker from "../components/DateRangePicker";
import MediaLightbox from "../components/MediaLightbox";


export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [updates, setUpdates] = useState([]);
  const [loadingUpdates, setLoadingUpdates] = useState(false);
  const [startDate, setStartDate] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1));
  const [endDate, setEndDate] = useState(() => new Date());
  const [lightboxItem, setLightboxItem] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);
  const [progressSaved, setProgressSaved] = useState(false);
  const progressTimer = useRef(null);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deletingProject, setDeletingProject] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [unlinking, setUnlinking] = useState(false);
  const [unlinkResult, setUnlinkResult] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [generatingToken, setGeneratingToken] = useState(false);
  const [shareLinkCopied, setShareLinkCopied] = useState(false);
  const [generatingCustomToken, setGeneratingCustomToken] = useState(false);
  const [shareLinkCustomCopied, setShareLinkCustomCopied] = useState(false);
  const [customSelectedIds, setCustomSelectedIds] = useState(() => new Set());
  const [savingCustom, setSavingCustom] = useState(false);
  const [customFilter, setCustomFilter] = useState("all");
  const [customMediaType, setCustomMediaType] = useState("all"); // "all" | "images" | "text"

  const setRange = (days) => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - days);
    start.setHours(0, 0, 0, 0);
    setStartDate(start);
    setEndDate(end);
  };

  useEffect(() => {
    getDoc(doc(db, "projects", id)).then((snap) => {
      if (!snap.exists()) {
        setError("Project not found");
        setLoading(false);
        return;
      }
      setProject({ id: snap.id, ...snap.data() });
      setLoading(false);
    }).catch((err) => {
      setError(err.message);
      setLoading(false);
    });
  }, [id]);

  const loadUpdates = useCallback(async () => {
    setLoadingUpdates(true);
    try {
      const snap = await getDocs(query(
        collection(db, "update_info"),
        where("projectId", "==", id)
      ));
      const items = snap.docs
        .map((d) => ({ uuid: d.id, ...d.data(), storageUrl: d.data().url }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setUpdates(items);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingUpdates(false);
    }
  }, [id]);

  useEffect(() => {
    if (project) loadUpdates();
  }, [project, loadUpdates]);

  useEffect(() => {
    if (project?.customTimelineUpdates) {
      setCustomSelectedIds(new Set(project.customTimelineUpdates));
    }
  }, [project?.customTimelineUpdates]);

  const handleProgressChange = (e) => {
    const val = Number(e.target.value);
    setProject((p) => ({ ...p, progress: val }));
    setProgressSaved(false);
    if (progressTimer.current) clearTimeout(progressTimer.current);
    progressTimer.current = setTimeout(async () => {
      try {
        await updateDoc(doc(db, "projects", id), { progress: val });
        setProgressSaved(true);
        setTimeout(() => setProgressSaved(false), 2000);
      } catch (err) {
        console.error(err);
      }
    }, 1000);
  };

  const handleDelete = async () => {
    setDeletingProject(true);
    try {
      const linkedSnap = await getDocs(query(collection(db, "update_info"), where("projectId", "==", id)));
      for (const updateSnap of linkedSnap.docs) {
        const update = { uuid: updateSnap.id, ...updateSnap.data() };
        const paths = [update.storagePath, update.thumbnailStoragePath].filter(Boolean);
        await Promise.allSettled(
          paths.map((path) =>
            deleteObject(ref(storage, path)).catch((err) => {
              if (err?.code !== "storage/object-not-found") {
                throw err;
              }
            })
          )
        );
        await deleteDoc(doc(db, "update_info", update.uuid));
      }
      await deleteDoc(doc(db, "projects", id));
      navigate("/projects");
    } catch (err) {
      console.error(err);
    } finally {
      setDeletingProject(false);
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/") && !file.type.startsWith("video/")) return;
    setUploading(true);
    try {
      const storageRef = ref(storage, `updates/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      await addDoc(collection(db, "update_info"), {
        type: file.type.startsWith("video/") ? "video" : "image",
        chatId: null,
        createdAt: Timestamp.now(),
        processing: false,
        url,
        storagePath: storageRef.fullPath,
        fileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
        projectId: id,
      });
      loadUpdates();
    } catch (err) {
      console.error(err);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const visibleUpdates = updates.filter((update) => {
    if (!update.createdAt?.seconds) return false;
    const createdAt = new Date(update.createdAt.seconds * 1000);
    const endOfDay = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate(), 23, 59, 59);
    return createdAt >= startDate && createdAt <= endOfDay;
  });

  const customUpdates = updates.filter((u) => u.type !== "file");

  const toggleSelect = (uuid) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(uuid)) next.delete(uuid);
      else next.add(uuid);
      return next;
    });
  };

  const selectAllVisible = () => setSelectedIds(new Set(visibleUpdates.map((u) => u.uuid)));
  const clearSelection = () => {
    setSelectedIds(new Set());
    setSelectMode(false);
  };

  const handleUnlinkSelected = async () => {
    const ids = [...selectedIds];
    if (!ids.length) return;
    if (!window.confirm(`Unlink ${ids.length} selected update${ids.length === 1 ? "" : "s"} from this project?`)) return;

    setUnlinking(true);
    setUnlinkResult(null);
    try {
      await Promise.all(ids.map((uuid) => updateDoc(doc(db, "update_info", uuid), { projectId: null })));
      setUpdates((prev) => prev.filter((u) => !selectedIds.has(u.uuid)));
      setLightboxItem((current) => (current && selectedIds.has(current.uuid) ? null : current));
      setSelectedIds(new Set());
      setSelectMode(false);
      setUnlinkResult(`${ids.length} unlinked`);
    } catch (err) {
      console.error(err);
      setUnlinkResult("Unlink failed");
    } finally {
      setUnlinking(false);
    }
  };

  const generateToken = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let result = "";
    for (let i = 0; i < 12; i++) result += chars.charAt(Math.floor(Math.random() * chars.length));
    return result;
  };

  const handleGenerateShareLink = async () => {
    setGeneratingToken(true);
    try {
      const token = generateToken();
      await updateDoc(doc(db, "projects", id), { shareToken: token });
      setProject((p) => ({ ...p, shareToken: token }));
    } catch (err) {
      console.error(err);
    } finally {
      setGeneratingToken(false);
    }
  };

  const handleCopyShareLink = async () => {
    const url = `${window.location.origin}/share/${project.shareToken}`;
    await navigator.clipboard.writeText(url);
    setShareLinkCopied(true);
    setTimeout(() => setShareLinkCopied(false), 2000);
  };

  const handleRevokeShareLink = async () => {
    if (!window.confirm("Revoke this share link? Anyone with the link will lose access.")) return;
    try {
      await updateDoc(doc(db, "projects", id), { shareToken: null });
      setProject((p) => ({ ...p, shareToken: null }));
    } catch (err) {
      console.error(err);
    }
  };

  const handleGenerateShareLinkCustom = async () => {
    setGeneratingCustomToken(true);
    try {
      const token = generateToken();
      await updateDoc(doc(db, "projects", id), { shareTokenCustom: token });
      setProject((p) => ({ ...p, shareTokenCustom: token }));
    } catch (err) {
      console.error(err);
    } finally {
      setGeneratingCustomToken(false);
    }
  };

  const handleCopyShareLinkCustom = async () => {
    const url = `${window.location.origin}/share/${project.shareTokenCustom}`;
    await navigator.clipboard.writeText(url);
    setShareLinkCustomCopied(true);
    setTimeout(() => setShareLinkCustomCopied(false), 2000);
  };

  const handleRevokeShareLinkCustom = async () => {
    if (!window.confirm("Revoke this custom timeline link? Anyone with the link will lose access.")) return;
    try {
      await updateDoc(doc(db, "projects", id), { shareTokenCustom: null });
      setProject((p) => ({ ...p, shareTokenCustom: null }));
    } catch (err) {
      console.error(err);
    }
  };

  const toggleCustomSelect = (uuid) => {
    setCustomSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(uuid)) next.delete(uuid);
      else next.add(uuid);
      return next;
    });
  };

  const handleSelectAllCustom = () => {
    setCustomSelectedIds(new Set(
      customUpdates
        .filter((u) => {
          if (customMediaType === "images" && u.type !== "image" && u.type !== "video") return false;
          if (customMediaType === "text" && u.type !== "text") return false;
          return true;
        })
        .map((u) => u.uuid)
    ));
  };

  const handleClearCustom = () => setCustomSelectedIds(new Set());

  const handleSaveCustomSelection = async () => {
    setSavingCustom(true);
    try {
      const ids = [...customSelectedIds];
      await updateDoc(doc(db, "projects", id), { customTimelineUpdates: ids });
      setProject((p) => ({ ...p, customTimelineUpdates: ids }));
    } catch (err) {
      console.error(err);
    } finally {
      setSavingCustom(false);
    }
  };

  if (loading) return <div className="text-center py-12"><p className="text-gray-400">Loading...</p></div>;
  if (error) return <p className="text-red-500 text-center">{error}</p>;
  if (!project) return null;

  return (
    <div>
      <div className="flex items-start justify-between mb-6">
        <div>
          <Link to="/projects" className="text-sm text-blue-600 hover:underline no-underline">Back to Projects</Link>
          <h1 className="text-2xl font-bold text-gray-900 mt-1">{project.name}</h1>
        </div>
        <div className="flex gap-2">
          <Link to={`/projects/${id}/edit`} className="inline-flex items-center px-3 py-1.5 bg-gray-100 text-gray-700 text-sm rounded-md hover:bg-gray-200 no-underline">Edit</Link>
          <Link to={`/projects/${id}/link-telegram`} className="px-3 py-1.5 bg-teal-600 text-white text-sm rounded-md hover:bg-teal-700 no-underline">Link Telegram Updates</Link>
        </div>
      </div>

      <button onClick={() => setDeleteConfirm(true)} className="px-4 py-2 bg-red-600 text-white text-sm font-bold rounded-md hover:bg-red-700 cursor-pointer mb-6">Delete Project</button>

      {deleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center" onClick={() => setDeleteConfirm(false)}>
          <div className="bg-white rounded-lg p-6 max-w-sm" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Delete this project and all its media?</h3>
            <div className="flex gap-3 mt-4">
              <button onClick={handleDelete} disabled={deletingProject} className="px-4 py-2 bg-red-600 text-white text-sm rounded-md hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">
                {deletingProject ? "Deleting..." : "Delete"}
              </button>
              <button onClick={() => setDeleteConfirm(false)} disabled={deletingProject} className="px-4 py-2 bg-gray-100 text-gray-700 text-sm rounded-md hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">Cancel</button>
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-0 border-b border-gray-200 mb-6">
        <button onClick={() => setActiveTab("overview")} className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer bg-transparent ${activeTab === "overview" ? "border-blue-600 text-blue-600" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
          Overview
        </button>
        <button onClick={() => setActiveTab("updates")} className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer bg-transparent ${activeTab === "updates" ? "border-blue-600 text-blue-600" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
          Linked Updates
          {updates.length > 0 && <span className="ml-1.5 px-1.5 py-0.5 text-[10px] bg-gray-100 text-gray-500 rounded-full">{updates.length}</span>}
        </button>
        <button onClick={() => setActiveTab("custom")} className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer bg-transparent ${activeTab === "custom" ? "border-blue-600 text-blue-600" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
          Custom Timeline
        </button>
      </div>

      {activeTab === "overview" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="md:col-span-2 space-y-3">
            <div><span className="text-sm text-gray-400">Status</span><div className="mt-0.5"><StatusBadge status={project.status} /></div></div>
            {project.location && <div><span className="text-sm text-gray-400">Location</span><p className="text-gray-900">{project.location}</p></div>}
            {project.description && <div><span className="text-sm text-gray-400">Description</span><p className="text-gray-900 whitespace-pre-wrap">{project.description}</p></div>}
            {project.keywords?.length > 0 && (
              <div><span className="text-sm text-gray-400">Keywords</span><div className="flex flex-wrap gap-1.5 mt-1">{project.keywords.map((kw) => <span key={kw} className="px-2.5 py-1 bg-blue-50 text-blue-700 text-xs rounded-full">{kw}</span>)}</div></div>
            )}
          </div>
          <div className="space-y-3">
            {project.budget != null && <div><span className="text-sm text-gray-400">Budget</span><p className="text-lg font-semibold text-gray-900">${Number(project.budget).toLocaleString()}</p></div>}
            {project.startDate && <div><span className="text-sm text-gray-400">Start Date</span><p className="text-gray-900">{new Date(project.startDate.seconds * 1000).toLocaleDateString()}</p></div>}
            {project.endDate && <div><span className="text-sm text-gray-400">End Date</span><p className="text-gray-900">{new Date(project.endDate.seconds * 1000).toLocaleDateString()}</p></div>}
            <div>
              <span className="text-sm text-gray-400">Progress</span>
              <div className="flex items-center gap-3 mt-1">
                <input type="range" min="0" max="100" value={project.progress ?? 0} onChange={handleProgressChange} className="flex-1 accent-blue-600 cursor-pointer" />
                <span className="text-lg font-bold text-gray-900 min-w-[3ch] text-right">{project.progress ?? 0}%</span>
              </div>
              <p className="text-[11px] text-gray-400 mt-0.5 min-h-[1em]">{progressSaved ? "Saved" : "\u00A0"}</p>
            </div>
          </div>
        </div>
      )}

      {activeTab === "updates" && (
        <section className="mb-8">
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-4">
            <h3 className="text-sm font-semibold text-gray-700 mb-1">Full Timeline Link</h3>
            <p className="text-xs text-gray-400 mb-2">Share all updates including text and images.</p>
            {project.shareToken ? (
              <div className="flex items-center gap-2">
                <input type="text" readOnly value={`${window.location.origin}/share/${project.shareToken}`} className="flex-1 px-3 py-1.5 text-sm text-gray-700 bg-white border border-gray-300 rounded-md" />
                <button onClick={handleCopyShareLink} className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer whitespace-nowrap">
                  {shareLinkCopied ? "Copied!" : "Copy"}
                </button>
                <button onClick={handleRevokeShareLink} className="px-3 py-1.5 text-sm bg-white border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 cursor-pointer whitespace-nowrap">
                  Revoke
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <button onClick={handleGenerateShareLink} disabled={generatingToken} className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 cursor-pointer whitespace-nowrap">
                  {generatingToken ? "Generating..." : "Generate Link"}
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-xl font-semibold text-gray-900">Linked Updates</h2>
              <span className="text-sm text-gray-400">{updates.length} total</span>
              {unlinkResult && <span className="text-sm text-gray-500">{unlinkResult}</span>}
            </div>
            <div className="flex gap-2 flex-wrap">
              {selectMode ? (
                <>
                  <button onClick={selectAllVisible} disabled={!visibleUpdates.length || unlinking} className="px-3 py-1 text-xs bg-white border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">
                    Select All Visible
                  </button>
                  <button onClick={handleUnlinkSelected} disabled={!selectedIds.size || unlinking} className="px-3 py-1 text-xs bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">
                    {unlinking ? "Unlinking..." : `Unlink Selected (${selectedIds.size})`}
                  </button>
                  <button onClick={clearSelection} disabled={unlinking} className="px-3 py-1 text-xs bg-white border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">
                    Cancel
                  </button>
                </>
              ) : (
                <button onClick={() => setSelectMode(true)} className="px-3 py-1 text-xs bg-white border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 cursor-pointer">
                  Select
                </button>
              )}
              <button onClick={() => fileInputRef.current?.click()} disabled={uploading} className="px-3 py-1 text-xs bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 cursor-pointer">
                {uploading ? "Uploading..." : "+ Upload"}
              </button>
              <input ref={fileInputRef} type="file" accept="image/*,video/*" className="hidden" onChange={handleUpload} />
            </div>
          </div>
          <div className="mb-3 flex items-center gap-3 flex-wrap">
            <DateRangePicker startDate={startDate} endDate={endDate} onStartChange={(d) => setStartDate(d)} onEndChange={(d) => setEndDate(d)} />
            <div className="flex items-center gap-1">
              <button onClick={() => setRange(0)} className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded hover:bg-gray-200 cursor-pointer">1D</button>
              <button onClick={() => setRange(3)} className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded hover:bg-gray-200 cursor-pointer">3D</button>
              <button onClick={() => setRange(5)} className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded hover:bg-gray-200 cursor-pointer">5D</button>
              <span className="text-gray-300">|</span>
              <button onClick={() => setRange(7)} className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded hover:bg-gray-200 cursor-pointer">W</button>
              <button onClick={() => setRange(30)} className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded hover:bg-gray-200 cursor-pointer">M</button>
            </div>
          </div>
          {loadingUpdates ? (
            <div className="text-center py-8"><p className="text-gray-400 text-sm">Loading updates...</p></div>
          ) : updates.length === 0 ? (
            <div className="text-center py-8"><p className="text-gray-400 text-sm">No linked updates yet.</p></div>
          ) : visibleUpdates.length === 0 ? (
            <div className="text-center py-8"><p className="text-gray-400 text-sm">No linked updates in this date range.</p></div>
          ) : (
            <>
              {selectMode && (
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  <span className="text-xs text-gray-500">{selectedIds.size} selected</span>
                  <button onClick={() => setSelectedIds(new Set(visibleUpdates.map((u) => u.uuid)))} disabled={!visibleUpdates.length || unlinking} className="text-xs text-blue-600 hover:underline cursor-pointer bg-transparent border-none">
                    Select Visible
                  </button>
                  <button onClick={() => setSelectedIds(new Set())} disabled={unlinking} className="text-xs text-blue-600 hover:underline cursor-pointer bg-transparent border-none">
                    Clear Selection
                  </button>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                {visibleUpdates.map((update) => (
                  <div
                    key={update.uuid}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (selectMode) toggleSelect(update.uuid);
                      else setLightboxItem(update);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        if (selectMode) toggleSelect(update.uuid);
                        else setLightboxItem(update);
                      }
                    }}
                    className={`relative flex gap-3 bg-white border rounded-lg p-3 cursor-pointer border-gray-200 hover:bg-gray-50 transition-colors ${
                      selectMode && selectedIds.has(update.uuid) ? "ring-1 ring-blue-400 border-blue-400" : ""
                    }`}
                  >
                    {selectMode && (
                      <div className="absolute top-2 left-2 z-10">
                        <input type="checkbox" checked={selectedIds.has(update.uuid)} readOnly className="w-4 h-4 accent-blue-600 pointer-events-none" />
                      </div>
                    )}
                    <div className={`flex-1 min-w-0 flex flex-col ${selectMode ? "pl-5" : ""}`}>
                      {update.type === "text" ? (
                        <p className="text-sm text-gray-900 whitespace-pre-wrap line-clamp-5">{update.text?.replace(/\n/g, " | ")}</p>
                      ) : (
                        <div className="relative w-full aspect-video overflow-hidden rounded border border-gray-200 bg-gray-100">
                          {update.type === "video" ? (
                            <div className="relative w-full h-full">
                              {update.storageUrl ? <video src={update.storageUrl} className="w-full h-full object-cover" /> : <div className="flex items-center justify-center h-full text-gray-400 text-xs">Processing</div>}
                              <div className="absolute inset-0 flex items-center justify-center"><div className="w-8 h-8 bg-black/50 rounded-full flex items-center justify-center"><span className="text-white text-sm">?</span></div></div>
                            </div>
                          ) : update.storageUrl ? (
                            <img src={update.storageUrl} alt={update.fileName || ""} className="w-full h-full object-cover group-hover:scale-105 transition-transform" loading="lazy" />
                          ) : <div className="flex items-center justify-center h-full text-gray-400 text-xs">Processing</div>}
                        </div>
                      )}
                      {update.type !== "text" && update.text && (
                        <p className="text-sm text-gray-900 mt-1 truncate" title={update.text}>{update.text.replace(/\n/g, " | ")}</p>
                      )}
                      {update.fileName && <p className="text-xs text-gray-400 mt-1 truncate pr-10">{update.fileName}</p>}
                      {update.location && <p className="text-xs text-teal-600 mt-1 truncate pr-10" title={update.location}>&#x1f4cd; {update.location}</p>}
                      <p className="text-xs text-gray-400 mt-auto pt-1">{update.createdAt?.seconds ? new Date(update.createdAt.seconds * 1000).toLocaleString() : ""}</p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {activeTab === "custom" && (
        <section className="mb-8">
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-1">Custom Timeline Link</h3>
            <p className="text-xs text-gray-400 mb-2">Select specific updates below, save your selection, then share.</p>
            {project.shareTokenCustom ? (
              <div className="flex items-center gap-2">
                <input type="text" readOnly value={`${window.location.origin}/share/${project.shareTokenCustom}`} className="flex-1 px-3 py-1.5 text-sm text-gray-700 bg-white border border-gray-300 rounded-md" />
                <button onClick={handleCopyShareLinkCustom} className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 cursor-pointer whitespace-nowrap">
                  {shareLinkCustomCopied ? "Copied!" : "Copy"}
                </button>
                <button onClick={handleRevokeShareLinkCustom} className="px-3 py-1.5 text-sm bg-white border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 cursor-pointer whitespace-nowrap">
                  Revoke
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <button onClick={handleGenerateShareLinkCustom} disabled={generatingCustomToken} className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 cursor-pointer whitespace-nowrap">
                  {generatingCustomToken ? "Generating..." : "Generate Link"}
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-gray-600">
              {customSelectedIds.size} of {customUpdates.length} updates selected
              {project.customTimelineUpdates && customSelectedIds.size === new Set(project.customTimelineUpdates).size && (
                <span className="ml-2 text-xs text-green-600">(saved)</span>
              )}
            </p>
            <div className="flex items-center gap-2">
              <button onClick={handleSelectAllCustom} disabled={!updates.length} className="text-xs text-blue-600 hover:underline cursor-pointer bg-transparent border-none disabled:opacity-50 disabled:cursor-not-allowed">
                Select All
              </button>
              <button onClick={handleClearCustom} disabled={!customSelectedIds.size} className="text-xs text-blue-600 hover:underline cursor-pointer bg-transparent border-none disabled:opacity-50 disabled:cursor-not-allowed">
                Clear
              </button>
              <button onClick={handleSaveCustomSelection} disabled={savingCustom} className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 cursor-pointer">
                {savingCustom ? "Saving..." : "Save Selection"}
              </button>
            </div>
          </div>

          {customUpdates.length > 0 && (
            <>
              <div className="flex items-center gap-1 mb-2">
                {[
                  { key: "all", label: "All" },
                  { key: "images", label: "Media Only" },
                  { key: "text", label: "Text Only" },
                ].map((f) => (
                  <button
                    key={f.key}
                    onClick={() => setCustomMediaType(f.key)}
                    className={`px-2.5 py-1 text-xs rounded-md cursor-pointer border transition-colors ${
                      customMediaType === f.key
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 mb-3">
                {[
                  { key: "all", label: "All" },
                  { key: "selected", label: "Selected" },
                  { key: "unselected", label: "Unselected" },
                ].map((f) => (
                  <button
                    key={f.key}
                    onClick={() => setCustomFilter(f.key)}
                    className={`px-2.5 py-1 text-xs rounded-md cursor-pointer border transition-colors ${
                      customFilter === f.key
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {customUpdates.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-8">No linked updates to select from.</p>
          ) : (
            <div className="space-y-2">
              {customUpdates
                .filter((u) => {
                  if (customMediaType === "images" && u.type !== "image" && u.type !== "video") return false;
                  if (customMediaType === "text" && u.type !== "text") return false;
                  if (customFilter === "selected" && !customSelectedIds.has(u.uuid)) return false;
                  if (customFilter === "unselected" && customSelectedIds.has(u.uuid)) return false;
                  return true;
                })
                .map((update) => (
                <label
                  key={update.uuid}
                  className={`flex items-start gap-3 p-3 bg-white border rounded-lg cursor-pointer hover:bg-gray-50 transition-colors ${
                    customSelectedIds.has(update.uuid) ? "border-blue-400 ring-1 ring-blue-400" : "border-gray-200"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={customSelectedIds.has(update.uuid)}
                    onChange={() => toggleCustomSelect(update.uuid)}
                    className="mt-1 accent-blue-600"
                  />
                  <div className="flex-1 min-w-0">
                    {update.type === "text" ? (
                      <p className="text-sm text-gray-900 whitespace-pre-wrap line-clamp-2">{update.text?.replace(/\n/g, " | ")}</p>
                    ) : (
                      <div className="flex items-center gap-3">
                        <div className="w-16 h-12 flex-shrink-0 rounded overflow-hidden bg-gray-100 border border-gray-200">
                          {update.storageUrl ? (
                            update.type === "video" ? (
                              <video src={update.storageUrl} className="w-full h-full object-cover" />
                            ) : (
                              <img src={update.storageUrl} alt="" className="w-full h-full object-cover" />
                            )
                          ) : (
                            <div className="flex items-center justify-center h-full text-gray-400 text-[10px]">...</div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm text-gray-900 truncate">{update.text || update.fileName || "(media)"}</p>
                          {update.location && <p className="text-xs text-teal-600 mt-0.5 truncate" title={update.location}>&#x1f4cd; {update.location}</p>}
                        </div>
                      </div>
                    )}
                    <p className="text-xs text-gray-400 mt-1">{update.createdAt?.seconds ? new Date(update.createdAt.seconds * 1000).toLocaleString() : ""}</p>
                  </div>
                </label>
              ))}
            </div>
          )}
        </section>
      )}

      {lightboxItem && <MediaLightbox item={lightboxItem} onClose={() => setLightboxItem(null)} />}
    </div>
  );
}
