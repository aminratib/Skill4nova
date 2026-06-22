import { useEffect, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { apiRequest } from "../../lib/api";

type TrainerRequest = { id: number; target_title?: string; company_name?: string; status: string; budget?: number };

export default function RequestsPage() {
  const { token } = useAuth();
  const [requests, setRequests] = useState<TrainerRequest[]>([]);

  const loadRequests = async () => {
    if (!token) return;
    const data = await apiRequest<{ requests: TrainerRequest[] }>("/trainer/requests", token);
    setRequests(data.requests || []);
  };

  useEffect(() => {
    loadRequests();
  }, [token]);

  const updateStatus = async (requestId: number, status: string) => {
    if (!token) return;
    await apiRequest(`/trainer/requests/${requestId}`, token, {
      method: "PUT",
      body: JSON.stringify({ status }),
    });
    await loadRequests();
  };

  return (
    <div className="p-6 space-y-4">
      <h1 className="text-2xl font-semibold">Demandes Trainer (MySQL)</h1>
      <div className="bg-white rounded border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr><th className="p-3 text-left">Sujet</th><th className="p-3 text-left">Entreprise</th><th className="p-3 text-left">Statut</th><th className="p-3 text-right">Actions</th></tr>
          </thead>
          <tbody>
            {requests.map((request) => (
              <tr key={request.id} className="border-t">
                <td className="p-3">{request.target_title || "-"}</td>
                <td className="p-3">{request.company_name || "-"}</td>
                <td className="p-3">{request.status}</td>
                <td className="p-3 text-right space-x-2">
                  <button className="px-2 py-1 border rounded" onClick={() => updateStatus(request.id, "accepted")}>Accepter</button>
                  <button className="px-2 py-1 border rounded" onClick={() => updateStatus(request.id, "active")}>Activer</button>
                  <button className="px-2 py-1 border rounded text-red-600" onClick={() => updateStatus(request.id, "rejected")}>Refuser</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
