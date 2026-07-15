import { useState, useEffect } from "react";
import { collection, query, getDocs, orderBy } from "firebase/firestore";
import { db } from "../firebase";
import ProjectCard from "../components/ProjectCard";

export default function Dashboard() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, "projects"), orderBy("createdAt", "desc"));
    getDocs(q).then((snap) => {
      setProjects(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const counts = {
    total: projects.length,
    active: projects.filter((p) => p.status === "active").length,
    planned: projects.filter((p) => p.status === "planned").length,
    completed: projects.filter((p) => p.status === "completed").length,
  };

  const kpis = [
    { label: "Total Projects", value: counts.total, color: "bg-blue-500" },
    { label: "Active", value: counts.active, color: "bg-green-500" },
    { label: "Planned", value: counts.planned, color: "bg-yellow-500" },
    { label: "Completed", value: counts.completed, color: "bg-gray-400" },
  ];

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
          Construct<span className="text-blue-600">Track</span>
        </h1>
        <p className="text-sm text-gray-500 mt-1">Construction Project Dashboard</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="kpi-card bg-white rounded-xl p-5 border border-gray-200">
            <div className="flex items-center gap-3">
              <div className={`w-3.5 h-3.5 rounded-full ${kpi.color}`} />
              <span className="text-sm text-gray-500">{kpi.label}</span>
            </div>
            <p className="text-3xl font-bold text-gray-900 mt-3">{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-900">All Construction Projects</h2>
        <p className="text-sm text-gray-500">Browse and manage all construction projects</p>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <p className="text-gray-400">Loading...</p>
        </div>
      ) : projects.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-400">No projects yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}
    </div>
  );
}
