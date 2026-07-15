import { Routes, Route } from 'react-router-dom';
import Layout from './Layout';
import Dashboard from './pages/Dashboard';
import ProjectsList from './pages/ProjectsList';
import ProjectNew from './pages/ProjectNew';
import ProjectDetail from './pages/ProjectDetail';
import ProjectEdit from './pages/ProjectEdit';
import ProjectLinkTelegram from './pages/ProjectLinkTelegram';
import TelegramMedia from './pages/TelegramMedia';
import OcrTextExtraction from './pages/OcrTextExtraction';
import Settings from './pages/Settings';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="projects" element={<ProjectsList />} />
        <Route path="projects/new" element={<ProjectNew />} />
        <Route path="projects/:id" element={<ProjectDetail />} />
        <Route path="projects/:id/edit" element={<ProjectEdit />} />
        <Route path="projects/:id/link-telegram" element={<ProjectLinkTelegram />} />
        <Route path="telegram" element={<TelegramMedia />} />
        <Route path="ocr-text-extraction" element={<OcrTextExtraction />} />
        <Route path="settings" element={<Settings />} />
      </Route>
    </Routes>
  );
}
