import { useEffect, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { apiRequest } from "../../lib/api";

type Evaluation = { id: number; student_name?: string; training_title?: string; score?: number; comment?: string };

export default function EvaluationsPage() {
  const { token } = useAuth();
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);

  const loadEvaluations = async () => {
    if (!token) return;
    const data = await apiRequest<{ evaluations: Evaluation[] }>("/trainer/evaluations", token);
    setEvaluations(data.evaluations || []);
  };

  useEffect(() => {
    loadEvaluations();
  }, [token]);

  const editEvaluation = async (evaluation: Evaluation) => {
    if (!token) return;
    const score = window.prompt("Nouvelle note", String(evaluation.score ?? 0));
    if (score === null) return;
    await apiRequest(`/trainer/evaluations/${evaluation.id}`, token, {
      method: "PUT",
      body: JSON.stringify({ score: Number(score) }),
    });
    await loadEvaluations();
  };

  const deleteEvaluation = async (evaluation: Evaluation) => {
    if (!token) return;
    if (!window.confirm("Supprimer cette evaluation ?")) return;
    await apiRequest(`/trainer/evaluations/${evaluation.id}`, token, { method: "DELETE" });
    await loadEvaluations();
  };

  return (
    <div className="p-6 space-y-4">
      <h1 className="text-2xl font-semibold">Evaluations (MySQL)</h1>
      <div className="bg-white rounded border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr><th className="p-3 text-left">Apprenant</th><th className="p-3 text-left">Formation</th><th className="p-3 text-left">Note</th><th className="p-3 text-right">Actions</th></tr>
          </thead>
          <tbody>
            {evaluations.map((evaluation) => (
              <tr key={evaluation.id} className="border-t">
                <td className="p-3">{evaluation.student_name || "-"}</td>
                <td className="p-3">{evaluation.training_title || "-"}</td>
                <td className="p-3">{evaluation.score ?? "-"}</td>
                <td className="p-3 text-right space-x-2">
                  <button className="px-2 py-1 border rounded" onClick={() => editEvaluation(evaluation)}>Modifier</button>
                  <button className="px-2 py-1 border rounded text-red-600" onClick={() => deleteEvaluation(evaluation)}>Supprimer</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
