import { Link } from "react-router-dom";
import StatusBadge from "./StatusBadge";

const statusColors = {
  planned: "from-blue-400 to-blue-600",
  active: "from-emerald-500 to-emerald-700",
  "on-hold": "from-amber-500 to-amber-700",
  completed: "from-gray-500 to-gray-800",
};

export default function ProjectCard({ project }) {
  const gradient = statusColors[project.status] || statusColors.planned;

  return (
    <Link
      to={`/projects/${project.id}`}
      className="block bg-white border border-gray-200 rounded-lg overflow-hidden hover:shadow-md transition-shadow"
    >
      <div className={`h-28 bg-gradient-to-br ${gradient} relative`}>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_80%,rgba(255,255,255,0.15)_0%,transparent_60%)]" />
        <div className="absolute bottom-3 left-4 right-4">
          <h3 className="text-white font-semibold text-lg truncate">{project.name}</h3>
        </div>
      </div>
      <div className="p-4 space-y-2">
        <div className="flex items-center gap-2">
          <StatusBadge status={project.status} />
          {project.location && (
            <span className="text-xs text-gray-400 truncate">{project.location}</span>
          )}
        </div>
        {project.description && (
          <p className="text-xs text-gray-500 line-clamp-2">{project.description}</p>
        )}
        <div className="flex items-center justify-between pt-1">
          <span className="text-xs text-gray-400">
            {project.createdAt?.toDate?.().toLocaleDateString() || ""}
          </span>
          {project.progress != null && (
            <span className="text-xs font-semibold text-gray-600">{project.progress}%</span>
          )}
        </div>
        {project.progress != null && (
          <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="progress-fill h-full rounded-full"
              style={{ width: `${project.progress}%` }}
            />
          </div>
        )}
      </div>
    </Link>
  );
}
