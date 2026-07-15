import { useState } from "react";
import { doc, deleteDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions, storage } from "../firebase";
import { deleteObject, ref } from "firebase/storage";
import DateRangePicker from "../components/DateRangePicker";
import MediaLightbox from "../components/MediaLightbox";
import { useUpdateInfo } from "../context/UpdateInfoContext";

function formatDate(d) {
  return d?.seconds ? new Date(d.seconds * 1000).toLocaleString() : "";
}

export default function TelegramMedia() {
  const { updates, loading } = useUpdateInfo();
  const [error, setError] = useState(null);
  const [lightboxItem, setLightboxItem] = useState(null);
  const now = new Date();
  const [startDate, setStartDate] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [endDate, setEndDate] = useState(() => new Date(now.getFullYear(), now.getMonth() + 1, 0));
  const [columns, setColumns] = useState(null);
  const [retrying, setRetrying] = useState(false);
  const [retryResult, setRetryResult] = useState(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [deleting, setDeleting] = useState(false);
  const [deleteResult, setDeleteResult] = useState(null);

  const handleRetry = async () => {
    const processing = updates.filter((u) => u.processing);
    if (!processing.length) return;
    setRetrying(true);
    setRetryResult(null);
    try {
      const fn = httpsCallable(functions, "retryProcessing");
      const result = await fn({ items: processing });
      setRetryResult(result.data.re_enqueued);
    } catch (err) {
      console.error(err);
    } finally {
      setRetrying(false);
    }
  };

  const toggleSelect = (uuid) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(uuid)) next.delete(uuid);
      else next.add(uuid);
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
    setSelectMode(false);
  };

  const deleteUpdateInfo = async (update) => {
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
  };

  const handleDelete = async (targets) => {
    const items = Array.isArray(targets) ? targets : [targets];
    if (!items.length) return;

    const confirmText =
      items.length === 1
        ? "Delete this update_info record and its uploaded media?"
        : `Delete these ${items.length} update_info records and their uploaded media?`;

    if (!window.confirm(confirmText)) return;

    setDeleting(true);
    setDeleteResult(null);
    try {
      await Promise.all(items.map((item) => deleteUpdateInfo(item)));
      setDeleteResult(`${items.length} deleted`);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        items.forEach((item) => next.delete(item.uuid));
        return next;
      });
      if (lightboxItem && items.some((item) => item.uuid === lightboxItem.uuid)) {
        setLightboxItem(null);
      }
      if (items.length > 1) {
        setSelectMode(false);
      }
    } catch (err) {
      console.error(err);
      setDeleteResult("Delete failed");
    } finally {
      setDeleting(false);
    }
  };

  const filtered = updates.filter((u) => {
    if (!u.createdAt?.seconds) return false;
    const d = new Date(u.createdAt.seconds * 1000);
    return d >= startDate && d <= new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate(), 23, 59, 59);
  });

  const grouped = filtered.reduce((acc, u) => {
    const d = new Date(u.createdAt.seconds * 1000);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(u);
    return acc;
  }, {});

  const sortedGroups = Object.entries(grouped).sort(([a], [b]) => b.localeCompare(a));
  const visibleIds = filtered.map((u) => u.uuid);
  const selectedUpdates = updates.filter((u) => selectedIds.has(u.uuid));

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Telegram Media</h1>
          <p className="text-sm text-gray-500 mt-1">
            {loading ? "Connecting..." : `${updates.length} message${updates.length === 1 ? "" : "s"} from Telegram`}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs flex-wrap">
          <button
            onClick={handleRetry}
            disabled={retrying}
            className="px-2 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
          >
            {retrying ? (
              <><span className="inline-block w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />Retrying</>
            ) : "Retry Processing"}
          </button>
          {retryResult !== null && <span className="text-gray-500">{retryResult} enqueued</span>}
          {deleteResult !== null && <span className="text-gray-500">{deleteResult}</span>}
          <span className="inline-block w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <span className="text-gray-500">Live</span>
        </div>
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg p-3 mb-6">{error}</div>}

      <div className="flex flex-wrap items-center gap-4 mb-6">
        <DateRangePicker startDate={startDate} endDate={endDate} onStartChange={setStartDate} onEndChange={setEndDate} />
        <button onClick={() => { setStartDate(new Date(now.getFullYear(), now.getMonth(), 1)); setEndDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)); }} className="text-xs text-blue-500 hover:underline cursor-pointer bg-transparent border-none">Clear</button>
        <div className="flex items-center gap-1 border border-gray-300 rounded overflow-hidden">
          <button onClick={() => setColumns(null)} className={`px-2 py-1 text-xs ${columns === null ? "bg-blue-500 text-white" : "bg-white text-gray-600 hover:bg-gray-100"} cursor-pointer`}>Auto</button>
          {[1, 2, 3].map((n) => (
            <button key={n} onClick={() => setColumns(n)} className={`px-2 py-1 text-xs ${columns === n ? "bg-blue-500 text-white" : "bg-white text-gray-600 hover:bg-gray-100"} cursor-pointer`}>{n}</button>
          ))}
        </div>
        <div className="flex items-center gap-2 ml-auto flex-wrap">
          {selectMode ? (
            <>
              <button
                onClick={() => setSelectedIds(new Set(visibleIds))}
                disabled={!visibleIds.length || deleting}
                className="px-3 py-1 text-xs border border-gray-300 rounded bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Select All Visible
              </button>
              <button
                onClick={() => handleDelete(selectedUpdates)}
                disabled={!selectedUpdates.length || deleting}
                className="px-3 py-1 text-xs bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {deleting ? "Deleting..." : `Delete Selected (${selectedUpdates.length})`}
              </button>
              <button
                onClick={clearSelection}
                disabled={deleting}
                className="px-3 py-1 text-xs border border-gray-300 rounded bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              onClick={() => setSelectMode(true)}
              className="px-3 py-1 text-xs border border-gray-300 rounded bg-white text-gray-700 hover:bg-gray-50"
            >
              Select
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20"><p className="text-gray-400 text-lg mb-2">Loading...</p></div>
      ) : updates.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-gray-400 text-lg mb-2">No Telegram messages yet</p>
          <p className="text-gray-400 text-sm">Send a message to your bot and it will appear here in real time.</p>
        </div>
      ) : (
        <div>
          {sortedGroups.map(([key, group]) => (
            <div key={key} className="mb-6">
              <h2 className="text-base font-semibold text-gray-900 mb-2">
                {new Date(Number(key.split("-")[0]), Number(key.split("-")[1])).toLocaleString("default", { month: "long", year: "numeric" })}
              </h2>
              <div
                className="grid gap-4"
                style={{ gridTemplateColumns: columns ? `repeat(${columns}, minmax(0, 1fr))` : "repeat(auto-fill, minmax(224px, 1fr))" }}
              >
                {group.map((update) => (
                  <div
                    key={update.uuid}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      if (selectMode) {
                        toggleSelect(update.uuid);
                      } else {
                        setLightboxItem(update);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        if (selectMode) toggleSelect(update.uuid);
                        else setLightboxItem(update);
                      }
                    }}
                    className={`relative flex flex-col bg-white border rounded-lg overflow-hidden hover:shadow-md transition-shadow cursor-pointer h-56 ${
                      selectMode && selectedIds.has(update.uuid) ? "border-blue-400 ring-1 ring-blue-400" : "border-gray-200"
                    }`}
                  >
                    {selectMode && (
                      <div className="absolute top-2 left-2 z-10">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(update.uuid)}
                          readOnly
                          className="w-4 h-4 accent-blue-600 pointer-events-none"
                        />
                      </div>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(update);
                      }}
                      disabled={deleting}
                      className="absolute top-2 right-2 z-10 px-2 py-1 text-[10px] font-medium rounded bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Delete
                    </button>
                    {update.type === "text" ? (
                      <div className="p-3 flex-1">
                        <p className="text-xs text-gray-900 whitespace-pre-wrap line-clamp-4">{update.text}</p>
                      </div>
                    ) : (
                      <div className="w-full h-28 bg-gray-100 overflow-hidden relative group">
                        {update.type === "video" ? (
                          <>
                            {update.url ? (
                              <video src={update.url} className="w-full h-full object-cover pointer-events-none" />
                            ) : (
                              <div className="flex items-center justify-center h-full text-gray-400 text-xs">Processing</div>
                            )}
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                              <div className="w-8 h-8 bg-black/50 rounded-full flex items-center justify-center group-hover:bg-black/70 transition-colors">
                                <span className="text-white text-sm">?</span>
                              </div>
                            </div>
                          </>
                        ) : update.url ? (
                          <img src={update.url} alt={update.fileName || ""} className="w-full h-full object-cover group-hover:scale-105 transition-transform pointer-events-none" loading="lazy" />
                        ) : (
                          <div className="flex items-center justify-center h-full text-gray-400 text-xs">Processing</div>
                        )}
                      </div>
                    )}
                    <div className="p-2 border-t border-gray-100 mt-auto">
                      {update.type !== "text" && update.fileName && <p className="text-[10px] text-gray-500 mb-1 truncate pr-14">{update.fileName}</p>}
                      {update.type !== "text" && update.text && <p className="text-[10px] text-gray-600 mb-1 pr-14 line-clamp-2">{update.text}</p>}
                      <div className="text-[10px] text-gray-400"><span>{formatDate(update.createdAt)}</span></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {lightboxItem && <MediaLightbox item={lightboxItem} onClose={() => setLightboxItem(null)} />}
    </div>
  );
}
