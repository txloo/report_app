import { useState, useEffect, useMemo } from "react";
import { collection, query, orderBy, onSnapshot } from "firebase/firestore";
import { db } from "./firebase";
import Header from "./components/Header";
import FileGallery from "./components/FileGallery";
import "./App.css";

const TABS = ["All", "Text", "Files"];

export default function App() {
  const [messages, setMessages] = useState([]);
  const [chats, setChats] = useState([]);
  const [reports, setReports] = useState([]);
  const [view, setView] = useState("messages");
  const [tab, setTab] = useState("All");
  const [loading, setLoading] = useState(true);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(null);

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const idx = prev.indexOf(id);
      if (idx !== -1) {
        const next = [...prev];
        next.splice(idx, 1);
        return next;
      }
      return [...prev, id];
    });
  };

  const selectAll = () => {
    const ids = monthMessages.filter((m) => m.storagePath).map((m) => m.id);
    setSelectedIds(ids);
  };

  const handleGeneratePdf = async () => {
    if (selectedIds.length === 0) return;

    setGenerating(true);
    try {
      const items = selectedIds
        .map((id) => {
          const m = messages.find((msg) => msg.id === id);
          return {
            storagePath: m.storagePath,
            mimeType: m.mimeType,
            caption: m.caption,
            fileName: m.fileName,
            text: m.text,
            createdAt: m.createdAt?.toDate?.().toISOString() || null,
          };
        });

      const resp = await fetch(`/api/generatePdf`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items }),
        }
      );
      if (!resp.ok) {
        throw new Error(`Server error: ${resp.status}`);
      }
      const { url } = await resp.json();
      window.open(url, "_blank");
      setSelecting(false);
      setSelectedIds([]);
    } catch (err) {
      console.error("PDF generation failed:", err);
    } finally {
      setGenerating(false);
    }
  };

  useEffect(() => {
    const q = query(collection(db, "messages"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      const msgs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setMessages(msgs);
      setLoading(false);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const q = query(collection(db, "chats"), orderBy("lastMessageAt", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      const chatList = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setChats(chatList);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const q = query(collection(db, "reports"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setReports(list);
    });
    return unsub;
  }, []);

  const chatById = useMemo(() => {
    const map = {};
    for (const c of chats) {
      map[c.chatId] = c.title;
    }
    return map;
  }, [chats]);

  const filtered = messages.filter((m) => {
    if (tab === "Text") return !m.fileName;
    if (tab === "Files") return !!m.fileName;
    return true;
  });

  const grouped = useMemo(() => {
    const groups = {};
    for (const m of filtered) {
      const d = m.createdAt?.toDate?.();
      const key = d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` : "Unknown";
      if (!groups[key]) groups[key] = [];
      groups[key].push(m);
    }
    return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
  }, [filtered]);

  const monthLabel = (key) => {
    if (!key || key === "Unknown") return "Unknown";
    const [y, m] = key.split("-");
    return new Date(+y, +m - 1).toLocaleString("default", { month: "long", year: "numeric" });
  };

  const monthKeys = useMemo(() => grouped.map(([key]) => key), [grouped]);

  useEffect(() => {
    if (grouped.length > 0 && !monthKeys.includes(selectedMonth)) {
      setSelectedMonth(monthKeys[0]);
    }
  }, [monthKeys, selectedMonth, grouped.length]);

  const monthMessages = useMemo(() => {
    const entry = grouped.find(([key]) => key === selectedMonth);
    return entry ? entry[1] : [];
  }, [grouped, selectedMonth]);

  return (
    <div className="app">
      <Header view={view} onViewChange={setView} />
      <main className="main">
        {view === "reports" ? (
          <div className="reports-list">
            <h2>Generated Reports</h2>
            {reports.length === 0 ? (
              <div className="empty"><h2>No reports yet</h2><p>Generate a PDF from images to see it here.</p></div>
            ) : (
              reports.map((r) => (
                <a key={r.id} className="report-item" href={r.url} target="_blank" rel="noopener noreferrer">
                  <span className="report-name">{r.storagePath?.split("/").pop()}</span>
                  <span className="report-meta">{r.imageCount} images &middot; {r.createdAt?.toDate?.().toLocaleString() || "just now"}</span>
                </a>
              ))
            )}
          </div>
        ) : (
          <>
            <div className="toolbar">
              <div className="tabs">
                {TABS.map((t) => (
                  <button
                    key={t}
                    className={`tab ${tab === t ? "active" : ""}`}
                    onClick={() => setTab(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <select
                className="month-dropdown"
                value={selectedMonth || ""}
                onChange={(e) => setSelectedMonth(e.target.value)}
              >
                {monthKeys.map((key) => (
                  <option key={key} value={key}>{monthLabel(key)}</option>
                ))}
              </select>
              <button
                className={`select-btn ${selecting ? "active" : ""}`}
                onClick={() => {
                  setSelecting((v) => !v);
                  setSelectedIds([]);
                }}
              >
                {selecting ? "Cancel" : "Select"}
              </button>
            </div>
            {selecting && (
              <div className="selection-bar">
                <span>{selectedIds.length} selected</span>
                <button className="select-all-btn" onClick={selectAll}>Select All</button>
                <button className={`generate-btn${generating ? " generating" : ""}`} disabled={generating || selectedIds.length === 0} onClick={handleGeneratePdf}>
                  {generating ? "Generating..." : "Generate PDF"}
                </button>
              </div>
            )}
            {loading ? (
              <div className="empty"><h2>Loading...</h2></div>
            ) : grouped.length === 0 ? (
              <div className="empty"><h2>No messages yet</h2><p>Send messages, files, or images to the Telegram bot to see them here.</p></div>
            ) : !selectedMonth || monthMessages.length === 0 ? (
              <div className="empty"><h2>No messages in this period</h2></div>
            ) : (
              <section className="month-group">
                <h2 className="month-header">{monthLabel(selectedMonth)}</h2>
                <FileGallery
                  messages={monthMessages.map(m => ({ ...m, sender: chatById[m.chatId] || `Chat ${m.chatId}` }))}
                  selecting={selecting}
                  selectedIds={selectedIds}
                  onToggleSelect={toggleSelect}
                />
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
