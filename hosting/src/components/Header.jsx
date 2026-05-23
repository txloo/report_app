export default function Header({ view, onViewChange }) {
  return (
    <header className="header">
      <div className="header-left">
        <h1>Report Viewer</h1>
        <span>Files &amp; images from Telegram</span>
      </div>
      <nav className="header-tabs">
        <button
          className={`header-tab ${view === "messages" ? "active" : ""}`}
          onClick={() => onViewChange("messages")}
        >
          Messages
        </button>
        <button
          className={`header-tab ${view === "reports" ? "active" : ""}`}
          onClick={() => onViewChange("reports")}
        >
          Reports
        </button>
      </nav>
    </header>
  );
}
