import { Routes, Route } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Layout from "./Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ProjectsList from "./pages/ProjectsList";
import ProjectNew from "./pages/ProjectNew";
import ProjectDetail from "./pages/ProjectDetail";
import ProjectEdit from "./pages/ProjectEdit";
import ProjectLinkTelegram from "./pages/ProjectLinkTelegram";
import TelegramMedia from "./pages/TelegramMedia";
import OcrTextExtraction from "./pages/OcrTextExtraction";
import LocationExtraction from "./pages/LocationExtraction";
import Settings from "./pages/Settings";
import ProjectShare from "./pages/ProjectShare";

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f1f5f9] flex items-center justify-center">
        <div className="text-gray-400 text-sm">Loading…</div>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/share/:token" element={<ProjectShare />} />
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/share/:token" element={<ProjectShare />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/projects" element={<ProjectsList />} />
        <Route path="/projects/new" element={<ProjectNew />} />
        <Route path="/projects/:id" element={<ProjectDetail />} />
        <Route path="/projects/:id/edit" element={<ProjectEdit />} />
        <Route path="/projects/:id/link-telegram" element={<ProjectLinkTelegram />} />
        <Route path="/telegram" element={<TelegramMedia />} />
        <Route path="/ocr-text-extraction" element={<OcrTextExtraction />} />
        <Route path="/location-extraction" element={<LocationExtraction />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
    </Routes>
  );
}
