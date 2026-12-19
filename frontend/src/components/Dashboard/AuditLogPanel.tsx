import { useCallback, useEffect, useState } from "react";

const API_BASE = "http://localhost:8000";

interface AuditLog {
  id: string;
  user_id: string;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

const ENTITY_TYPES = [
  "transaction",
  "reconciliation_run",
  "mismatch",
  "comment",
  "settings",
];

const ACTIONS = [
  "transaction.upload",
  "reconciliation.run",
  "mismatch.resolve",
  "comment.add",
  "settings.update",
];

function AuditLogPanel() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [entityType, setEntityType] = useState("");
  const [action, setAction] = useState("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (entityType) params.set("entity_type", entityType);
      if (action) params.set("action", action);
      const query = params.toString();

      const response = await fetch(
        `${API_BASE}/api/audit-logs/${query ? `?${query}` : ""}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        },
      );

      if (!response.ok) {
        throw new Error("Failed to load audit logs.");
      }

      const data = (await response.json()) as AuditLog[];
      setLogs(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unknown error occurred.");
    } finally {
      setLoading(false);
    }
  }, [action, entityType]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const formatDetails = (details: Record<string, unknown>) => {
    const entries = Object.entries(details ?? {});
    if (entries.length === 0) return "—";
    return entries
      .map(([key, value]) => {
        const rendered =
          value === null || value === undefined
            ? "—"
            : typeof value === "object"
              ? JSON.stringify(value)
              : String(value);
        return `${key}: ${rendered}`;
      })
      .join(" · ");
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
          <div>
            <h2 className="text-xl font-semibold">Audit Log</h2>
            <p className="text-sm text-gray-500">
              Immutable record of your upload, reconciliation, review, and settings actions.
            </p>
          </div>
          <button
            onClick={loadLogs}
            disabled={loading}
            className="bg-gray-900 hover:bg-black text-white px-4 py-2 rounded text-sm disabled:bg-gray-400"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        <div className="flex flex-wrap gap-4 mb-4">
          <div className="flex flex-col">
            <label htmlFor="audit-entity-type" className="text-sm font-medium mb-1">
              Entity Type
            </label>
            <select
              id="audit-entity-type"
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
              className="p-2 border rounded"
            >
              <option value="">All Entities</option>
              {ENTITY_TYPES.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col">
            <label htmlFor="audit-action" className="text-sm font-medium mb-1">
              Action
            </label>
            <select
              id="audit-action"
              value={action}
              onChange={(e) => setAction(e.target.value)}
              className="p-2 border rounded"
            >
              <option value="">All Actions</option>
              {ACTIONS.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>
        </div>

        {error && <div role="alert" className="text-red-600 mb-4">{error}</div>}

        {loading ? (
          <div className="text-gray-500 py-6 text-center">Loading audit logs...</div>
        ) : logs.length === 0 ? (
          <div className="text-gray-500 py-6 text-center">No audit log entries found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse">
              <thead>
                <tr className="bg-gray-100 text-left text-sm text-gray-700">
                  <th className="px-4 py-2 border-b">Timestamp</th>
                  <th className="px-4 py-2 border-b">Action</th>
                  <th className="px-4 py-2 border-b">Entity</th>
                  <th className="px-4 py-2 border-b">Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="text-sm hover:bg-gray-50 align-top">
                    <td className="px-4 py-2 border-b whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="px-4 py-2 border-b whitespace-nowrap">
                      <span className="px-2 py-1 rounded bg-blue-100 text-blue-800 text-xs font-medium">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-2 border-b">
                      <div className="font-medium">{log.entity_type}</div>
                      {log.entity_id && (
                        <div className="text-xs text-gray-500 break-all">{log.entity_id}</div>
                      )}
                    </td>
                    <td className="px-4 py-2 border-b text-gray-700 break-words">
                      {formatDetails(log.details)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default AuditLogPanel;
