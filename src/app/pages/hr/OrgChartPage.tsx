 import { useState, useEffect, useRef } from "react";
import { useAuth } from "../../contexts/AuthContext";
import {
  Users,
  Plus,
  UserPlus,
  Edit,
  Trash2,
  ChevronDown,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  X,
  Check,
  MoreHorizontal,
  Maximize2,
  Minimize2
} from "lucide-react";

interface OrgNode {
  id: number;
  name: string;
  position: string;
  department: string;
  email: string;
  avatar?: string;
  manager_id: number | null;
  children?: OrgNode[];
}

export default function OrgChartPage() {
  const { token } = useAuth();
  const [loading, setLoading] = useState(true);
  const [orgData, setOrgData] = useState<OrgNode[]>([]);
  const [zoom, setZoom] = useState(100);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedManagerId, setSelectedManagerId] = useState<number | null>(null);
  const [hoveredNode, setHoveredNode] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [expandedNodes, setExpandedNodes] = useState<Set<number>>(new Set());
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Centre la scrollbar horizontalement au chargement
  useEffect(() => {
    if (!loading && scrollContainerRef.current) {
      const el = scrollContainerRef.current;
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    }
  }, [loading]);

  // Initialise les noeuds racines comme fermés (seul le directeur visible)
  useEffect(() => {
    if (orgData.length > 0) {
      setExpandedNodes(new Set());
    }
  }, [orgData]);

  const toggleExpand = (nodeId: number) => {
    setExpandedNodes(prev => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        // Collapse: ferme ce noeud et tous ses descendants
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  };
const [deletingNodeId, setDeletingNodeId] = useState<number | null>(null);
const [editingNode, setEditingNode] = useState<OrgNode | null>(null);
const [newEmployee, setNewEmployee] = useState({
  name: "",
  position: "",
  department: "",
  email: "",
  avatar: ""
});

  const loadOrgChart = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await fetch("http://localhost:5000/hr/orgchart", {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      if (response.ok) {
        const data = await response.json();
        setOrgData(data.orgchart || []);
      } else {
        setOrgData([]);
      }
    } catch (e) {
      console.error("Erreur chargement organigramme:", e);
      setOrgData([]);
    } finally {
      setLoading(false);
    }
  };

  // Charger l'organigramme depuis la base de données MySQL
  useEffect(() => {
    if (token) {
      loadOrgChart();
    }
  }, [token]);


// const loadDefaultData = () => {
//   setOrgData([
//     {
//       id: 1,
//       name: "Yassine El Mansouri",
//       position: "Directeur Général",
//       department: "Direction Générale",
//       email: "y.elmansouri@atlasfresh.ma",
//       manager_id: null,
//       children: [

//         {
//           id: 2,
//           name: "Salma Benjelloun",
//           position: "Assistante Administrative",
//           department: "Administration",
//           email: "s.benjelloun@atlasfresh.ma",
//           manager_id: 1
//         },

//         {
//           id: 3,
//           name: "Hamza Ait Lahcen",
//           position: "Comptable",
//           department: "Finance",
//           email: "h.aitlahcen@atlasfresh.ma",
//           manager_id: 1
//         },

//         {
//           id: 4,
//           name: "Imane Tazi",
//           position: "Responsable RH",
//           department: "Ressources Humaines",
//           email: "i.tazi@atlasfresh.ma",
//           manager_id: 1
//         },

//         {
//           id: 5,
//           name: "Reda Bennis",
//           position: "Chef de Production",
//           department: "Production",
//           email: "r.bennis@atlasfresh.ma",
//           manager_id: 1,
//           children: [

//             {
//               id: 6,
//               name: "Mehdi Chraibi",
//               position: "Superviseur Ligne 1",
//               department: "Production",
//               email: "m.chraibi@atlasfresh.ma",
//               manager_id: 5,
//               children: [
//                 {
//                   id: 7,
//                   name: "Nabil Ouhammou",
//                   position: "Opérateur Machine 1",
//                   department: "Production",
//                   email: "n.ouhammou@atlasfresh.ma",
//                   manager_id: 6
//                 },
//                 {
//                   id: 8,
//                   name: "Soufiane Idrissi",
//                   position: "Opérateur Machine 2",
//                   department: "Production",
//                   email: "s.idrissi@atlasfresh.ma",
//                   manager_id: 6
//                 },
//                 {
//                   id: 9,
//                   name: "Karim Laazizi",
//                   position: "Agent Préparation Fruits 1",
//                   department: "Production",
//                   email: "k.laazizi@atlasfresh.ma",
//                   manager_id: 6
//                 },
//                 {
//                   id: 10,
//                   name: "Omar Kadiri",
//                   position: "Agent Emballage 1",
//                   department: "Production",
//                   email: "o.kadiri@atlasfresh.ma",
//                   manager_id: 6
//                 }
//               ]
//             },

//             {
//               id: 11,
//               name: "Sara El Fassi",
//               position: "Superviseur Ligne 2",
//               department: "Production",
//               email: "s.elfassi@atlasfresh.ma",
//               manager_id: 5,
//               children: [
//                 {
//                   id: 12,
//                   name: "Zakaria Naciri",
//                   position: "Opérateur Machine 3",
//                   department: "Production",
//                   email: "z.naciri@atlasfresh.ma",
//                   manager_id: 11
//                 },
//                 {
//                   id: 13,
//                   name: "Ayoub Lahlou",
//                   position: "Opérateur Machine 4",
//                   department: "Production",
//                   email: "a.lahlou@atlasfresh.ma",
//                   manager_id: 11
//                 },
//                 {
//                   id: 14,
//                   name: "Hicham Amrani",
//                   position: "Agent Préparation Fruits 2",
//                   department: "Production",
//                   email: "h.amrani@atlasfresh.ma",
//                   manager_id: 11
//                 },
//                 {
//                   id: 15,
//                   name: "Youssef Berrada",
//                   position: "Agent Emballage 2",
//                   department: "Production",
//                   email: "y.berrada@atlasfresh.ma",
//                   manager_id: 11
//                 }
//               ]
//             },

//             {
//               id: 16,
//               name: "Jalal Skalli",
//               position: "Technicien Maintenance",
//               department: "Maintenance",
//               email: "j.skalli@atlasfresh.ma",
//               manager_id: 5
//             }

//           ]
//         },

//         {
//           id: 17,
//           name: "Nadia Kabbaj",
//           position: "Responsable Qualité",
//           department: "Qualité / Hygiène",
//           email: "n.kabbaj@atlasfresh.ma",
//           manager_id: 1,
//           children: [
//             {
//               id: 18,
//               name: "Adil Tahiri",
//               position: "Contrôleur Qualité 1",
//               department: "Qualité",
//               email: "a.tahiri@atlasfresh.ma",
//               manager_id: 17
//             },
//             {
//               id: 19,
//               name: "Mariam Saidi",
//               position: "Contrôleur Qualité 2",
//               department: "Qualité",
//               email: "m.saidi@atlasfresh.ma",
//               manager_id: 17
//             }
//           ]
//         },

//         {
//           id: 20,
//           name: "Othmane El Idrissi",
//           position: "Responsable Stock",
//           department: "Logistique",
//           email: "o.elidrissi@atlasfresh.ma",
//           manager_id: 1,
//           children: [
//             {
//               id: 21,
//               name: "Bilal Aouraghe",
//               position: "Magasinier 1",
//               department: "Logistique",
//               email: "b.aouraghe@atlasfresh.ma",
//               manager_id: 20
//             },
//             {
//               id: 22,
//               name: "Rachid Mernissi",
//               position: "Magasinier 2",
//               department: "Logistique",
//               email: "r.mernissi@atlasfresh.ma",
//               manager_id: 20
//             },
//             {
//               id: 23,
//               name: "Mustapha Zerouali",
//               position: "Chauffeur Livreur 1",
//               department: "Transport",
//               email: "m.zerouali@atlasfresh.ma",
//               manager_id: 20
//             },
//             {
//               id: 24,
//               name: "Hassan Laghmari",
//               position: "Chauffeur Livreur 2",
//               department: "Transport",
//               email: "h.laghmari@atlasfresh.ma",
//               manager_id: 20
//             }
//           ]
//         },

//         {
//           id: 25,
//           name: "Tarik Bennani",
//           position: "Responsable Commercial",
//           department: "Commercial",
//           email: "t.bennani@atlasfresh.ma",
//           manager_id: 1,
//           children: [
//             {
//               id: 26,
//               name: "Anas Boulahya",
//               position: "Commercial Terrain 1",
//               department: "Commercial",
//               email: "a.boulahya@atlasfresh.ma",
//               manager_id: 25
//             },
//             {
//               id: 27,
//               name: "Walid El Khatib",
//               position: "Commercial Terrain 2",
//               department: "Commercial",
//               email: "w.elkhatib@atlasfresh.ma",
//               manager_id: 25
//             },
//             {
//               id: 28,
//               name: "Lina Cherkaoui",
//               position: "Chargée Marketing",
//               department: "Marketing",
//               email: "l.cherkaoui@atlasfresh.ma",
//               manager_id: 25
//             }
//           ]
//         },

//         {
//           id: 29,
//           name: "Younes Abkari",
//           position: "Technicien Informatique",
//           department: "IT / Support",
//           email: "y.abkari@atlasfresh.ma",
//           manager_id: 1
//         },

//         {
//           id: 30,
//           name: "Ghita Rami",
//           position: "Agent Accueil",
//           department: "Accueil / Services Généraux",
//           email: "g.rami@atlasfresh.ma",
//           manager_id: 1
//         }

//       ]
//     }
//   ]);
// };



  // Fonction pour ajouter un employé dans l'organigramme
  const addEmployee = async (managerId: number | null, employee: Pick<OrgNode, 'name' | 'position' | 'department' | 'email' | 'avatar'>) => {
    try {
      const response = await fetch("http://localhost:5000/hr/orgchart/node", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...employee,
          manager_id: managerId,
        }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || "Erreur lors de l'ajout");
      }

      setNewEmployee({ name: "", position: "", department: "", email: "", avatar: "" });
      setShowAddModal(false);
      setSelectedManagerId(null);
      await loadOrgChart();
    } catch (e) {
      console.error("Erreur ajout organigramme:", e);
      alert((e as Error).message);
    }
  };

  // Fonction récursive pour ajouter un noeud dans l'arbre
  const addNodeToTree = (nodes: OrgNode[], parentId: number, newNode: OrgNode): OrgNode[] => {
    return nodes.map(node => {
      if (node.id === parentId) {
        return {
          ...node,
          children: [...(node.children || []), newNode]
        };
      }
      if (node.children) {
        return {
          ...node,
          children: addNodeToTree(node.children, parentId, newNode)
        };
      }
      return node;
    });
  };

  // Fonction pour supprimer un employé
  const deleteEmployee = async (nodeId: number) => {
    setDeletingNodeId(nodeId);
    try {
      const response = await fetch(`http://localhost:5000/hr/orgchart/node/${nodeId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || "Erreur lors de la suppression");
      }
      await loadOrgChart();
    } catch (e) {
      console.error("Erreur suppression organigramme:", e);
      alert((e as Error).message);
    } finally {
      setDeletingNodeId(null);
    }
  };

  // Fonction récursive pour supprimer un noeud de l'arbre
  const removeNodeFromTree = (nodes: OrgNode[], nodeId: number): OrgNode[] => {
    return nodes
      .filter(node => node.id !== nodeId)
      .map(node => ({
        ...node,
        children: node.children ? removeNodeFromTree(node.children, nodeId) : undefined
      }));
  };

  // Récupérer tous les IDs des noeuds
  const getAllNodeIds = (node: OrgNode): number[] => {
    return [node.id, ...(node.children?.flatMap(getAllNodeIds) || [])];
  };

  const renderNode = (node: OrgNode, level: number = 0) => {
    const isHovered = hoveredNode === node.id;
    const isDeleting = deletingNodeId === node.id;
    const hasChildren = node.children && node.children.length > 0;
    const isExpanded = expandedNodes.has(node.id);

    // Couleur de l'anneau selon le niveau hiérarchique
    const ringColor = level === 0
      ? 'ring-indigo-400 dark:ring-indigo-500'
      : level === 1
      ? 'ring-violet-400 dark:ring-violet-500'
      : 'ring-emerald-400 dark:ring-emerald-500';

    const borderColor = level === 0
      ? 'border-indigo-200 dark:border-indigo-700'
      : level === 1
      ? 'border-violet-200 dark:border-violet-700'
      : 'border-emerald-200 dark:border-emerald-700';

    const childCountBadgeBg = level === 0
      ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300'
      : level === 1
      ? 'bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300'
      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300';

    return (
      <div 
        key={node.id} 
        className={`flex flex-col items-center transition-all duration-500 ${isDeleting ? 'opacity-0 scale-75' : 'opacity-100 scale-100'}`}
      >
        {/* Carte employé */}
        <div 
          className={`bg-white dark:bg-slate-800 border ${isHovered ? borderColor : 'border-slate-200 dark:border-slate-700'} rounded-xl p-4 shadow-sm min-w-[220px] hover:shadow-xl transition-all duration-300 transform ${isHovered ? 'scale-105 -translate-y-1' : ''} relative group`}
          onMouseEnter={() => setHoveredNode(node.id)}
          onMouseLeave={() => setHoveredNode(null)}
        >
          <div className="flex items-center gap-3">
            <div className="relative shrink-0">
              <img
                src={node.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(node.name)}`}
                alt={node.name}
                className={`w-12 h-12 rounded-full ring-2 ${ringColor} object-cover transition-all duration-300`}
              />
              {/* Indicateur niveau */}
              {level === 0 && (
                <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-indigo-500 rounded-full border-2 border-white dark:border-slate-800 flex items-center justify-center">
                  <span className="text-white" style={{ fontSize: '8px', lineHeight: 1 }}>★</span>
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-slate-900 dark:text-white text-sm truncate">{node.name}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{node.position}</p>
              <p className={`text-xs font-medium truncate ${level === 0 ? 'text-indigo-600 dark:text-indigo-400' : level === 1 ? 'text-violet-600 dark:text-violet-400' : 'text-emerald-600 dark:text-emerald-400'}`}>{node.department}</p>
            </div>
          </div>

          {/* Boutons d'action au survol */}
          <div className={`absolute -top-3 -right-3 flex gap-1 transition-all duration-300 transform ${isHovered ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2 pointer-events-none'}`}>
            <button 
              onClick={(e) => { e.stopPropagation(); setSelectedManagerId(node.id); setShowAddModal(true); }}
              className="bg-emerald-500 hover:bg-emerald-600 text-white p-1.5 rounded-full shadow-md hover:shadow-lg transition-all transform hover:scale-110"
              title="Ajouter un employé sous ce manager"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button 
              onClick={(e) => { e.stopPropagation(); setEditingNode(node); setNewEmployee({ name: node.name, position: node.position, department: node.department, email: node.email, avatar: node.avatar || "" }); }}
              className="bg-blue-500 hover:bg-blue-600 text-white p-1.5 rounded-full shadow-md hover:shadow-lg transition-all transform hover:scale-110"
              title="Modifier cet employé"
            >
              <Edit className="w-4 h-4" />
            </button>
            <button 
              onClick={(e) => { e.stopPropagation(); deleteEmployee(node.id); }}
              className="bg-red-500 hover:bg-red-600 text-white p-1.5 rounded-full shadow-md hover:shadow-lg transition-all transform hover:scale-110"
              title="Supprimer cet employé"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bouton expand/collapse élégant */}
        {hasChildren && (
          <button
            onClick={() => toggleExpand(node.id)}
            className={`mt-2 flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium shadow-sm border transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 active:scale-95 ${
              isExpanded
                ? `${childCountBadgeBg} border-transparent`
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-600'
            }`}
            title={isExpanded ? 'Réduire' : `Voir les ${node.children!.length} membre${node.children!.length > 1 ? 's' : ''}`}
          >
            <span>{isExpanded ? `${node.children!.length} membre${node.children!.length > 1 ? 's' : ''}` : `${node.children!.length} membre${node.children!.length > 1 ? 's' : ''}`}</span>
            <ChevronDown className={`w-3 h-3 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} />
          </button>
        )}

        {/* Enfants avec animation */}
        {hasChildren && isExpanded && (
          <div className="flex flex-col items-center">
            <div className="w-0.5 h-5 bg-gradient-to-b from-slate-300 to-slate-200 dark:from-slate-600 dark:to-slate-700" />
            <div className="relative">
              {node.children!.length > 1 && (
                <div
                  className="absolute top-0 h-0.5 bg-gradient-to-r from-transparent via-slate-300 dark:via-slate-600 to-transparent"
                  style={{ left: 0, right: 0 }}
                />
              )}
              <div
                className="flex gap-6 pt-5"
                style={{
                  animation: 'fadeSlideIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) both',
                }}
              >
                {node.children!.map(child => renderNode(child, level + 1))}
              </div>
            </div>
          </div>
        )}

        <style>{`
          @keyframes fadeSlideIn {
            from { opacity: 0; transform: translateY(-12px); }
            to   { opacity: 1; transform: translateY(0); }
          }
        `}</style>
      </div>
    );
  };

  // Fonction pour modifier un employé
  const updateEmployee = async (nodeId: number, updatedData: Partial<OrgNode>) => {
    try {
      const response = await fetch(`http://localhost:5000/hr/orgchart/node/${nodeId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updatedData),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || "Erreur lors de la modification");
      }

      setEditingNode(null);
      setNewEmployee({ name: "", position: "", department: "", email: "", avatar: "" });
      await loadOrgChart();
    } catch (e) {
      console.error("Erreur modification organigramme:", e);
      alert((e as Error).message);
    }
  };

  // Fonction récursive pour modifier un noeud dans l'arbre
  const updateNodeInTree = (nodes: OrgNode[], nodeId: number, updatedData: Partial<OrgNode>): OrgNode[] => {
    return nodes.map(node => {
      if (node.id === nodeId) {
        return { ...node, ...updatedData };
      }
      if (node.children) {
        return {
          ...node,
          children: updateNodeInTree(node.children, nodeId, updatedData)
        };
      }
      return node;
    });
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-slate-500">Chargement de l'organigramme...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-white">Organigramme</h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1 text-sm">Gérez la structure hiérarchique de l'entreprise en toute fluidité</p>
        </div>
        <div className="flex gap-3 flex-wrap">
          <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-0.5">
            <button onClick={() => setZoom(Math.max(50, zoom - 10))} className="px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors">
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="px-3 py-1.5 text-sm text-slate-700 dark:text-slate-300 font-medium min-w-[60px] text-center">{zoom}%</span>
            <button onClick={() => setZoom(Math.min(150, zoom + 10))} className="px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors">
              <ZoomIn className="w-4 h-4" />
            </button>
            <button onClick={() => setZoom(100)} className="px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors">
              <RotateCcw className="w-4 h-4" />
            </button>
            <div className="w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />
            <button
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors"
              title={isFullscreen ? "Quitter le plein écran" : "Plein écran"}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
          <button 
            onClick={() => {
              setSelectedManagerId(null);
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-lg hover:from-indigo-700 hover:to-violet-700 transition-all text-sm shadow-sm hover:shadow-md transform hover:-translate-y-0.5"
          >
            <UserPlus className="w-4 h-4" />
            Ajouter un employé
          </button>
        </div>
      </div>

      {/* Indication d'utilisation */}
      <div className="bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-lg p-3">
        <p className="text-sm text-indigo-700 dark:text-indigo-300">
          💡 <strong>Astuce :</strong> Cliquez sur le badge <em>« N membres »</em> sous une carte pour déplier/replier ses collaborateurs. Survolez une carte pour faire apparaître les boutons d'ajout, modification et suppression.
        </p>
      </div>

      {/* Org Chart View */}
      <div className={
        isFullscreen
          ? "fixed inset-0 z-50 bg-white dark:bg-slate-900 flex flex-col"
          : "bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700"
      }>
        {/* Fullscreen header bar */}
        {isFullscreen && (
          <div className="flex items-center justify-between px-6 py-3 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shrink-0">
            <div className="flex items-center gap-3">
              <h2 className="font-bold text-slate-900 dark:text-white text-sm">Organigramme</h2>
              <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-0.5">
                <button onClick={() => setZoom(Math.max(50, zoom - 10))} className="px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 rounded-md transition-colors">
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="px-3 py-1.5 text-sm text-slate-700 dark:text-slate-300 font-medium min-w-[60px] text-center">{zoom}%</span>
                <button onClick={() => setZoom(Math.min(150, zoom + 10))} className="px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 rounded-md transition-colors">
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button onClick={() => setZoom(100)} className="px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 rounded-md transition-colors">
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>
            <button
              onClick={() => setIsFullscreen(false)}
              className="flex items-center gap-2 px-3 py-1.5 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              <Minimize2 className="w-4 h-4" />
              Quitter le plein écran
            </button>
          </div>
        )}
        <div ref={scrollContainerRef} className={`overflow-auto ${isFullscreen ? "flex-1 p-6" : "p-6 min-h-[600px] rounded-xl"}`}>
          <div style={{ minWidth: 'max-content', minHeight: 'max-content' }}>
            <div
              className="flex justify-center py-8 transition-transform duration-300"
              style={{
                transform: `scale(${zoom / 100})`,
                transformOrigin: 'top left',
                width: `${100 / (zoom / 100)}%`,
                minWidth: 'max-content',
              }}
            >
              {orgData.map(root => renderNode(root))}
            </div>
          </div>
        </div>
      </div>

      {/* Modal Modification Employé */}
      {editingNode && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-md transform transition-all duration-300 animate-in fade-in zoom-in">
            <div className="p-6 border-b border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Modifier l'employé
                </h3>
                <button 
                  onClick={() => {
                    setEditingNode(null);
                    setNewEmployee({ name: "", position: "", department: "", email: "", avatar: "" });
                  }}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Nom complet</label>
                <input 
                  type="text" 
                  value={newEmployee.name}
                  onChange={(e) => setNewEmployee({...newEmployee, name: e.target.value})}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Poste</label>
                <input 
                  type="text" 
                  value={newEmployee.position}
                  onChange={(e) => setNewEmployee({...newEmployee, position: e.target.value})}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Département</label>
                <input 
                  type="text" 
                  value={newEmployee.department}
                  onChange={(e) => setNewEmployee({...newEmployee, department: e.target.value})}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Email</label>
                <input 
                  type="email" 
                  value={newEmployee.email}
                  onChange={(e) => setNewEmployee({...newEmployee, email: e.target.value})}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Photo de profil</label>
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <img 
                      src={newEmployee.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${newEmployee.name || '?'}`} 
                      alt="Prévisualisation"
                      className="w-16 h-16 rounded-full ring-2 ring-slate-200 dark:ring-slate-600 object-cover"
                    />
                  </div>
                  <div className="flex-1">
                    <input 
                      type="file" 
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (ev) => {
                            setNewEmployee({...newEmployee, avatar: ev.target?.result as string});
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                      className="w-full text-sm text-slate-500 dark:text-slate-400
                        file:mr-4 file:py-2 file:px-4
                        file:rounded-lg file:border-0
                        file:text-sm file:font-medium
                        file:bg-indigo-50 dark:file:bg-indigo-900/30 file:text-indigo-700 dark:file:text-indigo-300
                        hover:file:bg-indigo-100 dark:hover:file:bg-indigo-900/50
                        cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-slate-200 dark:border-slate-700 flex gap-3 justify-end">
              <button 
                onClick={() => {
                  setEditingNode(null);
                  setNewEmployee({ name: "", position: "", department: "", email: "", avatar: "" });
                }}
                className="px-4 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                Annuler
              </button>
              <button 
                onClick={() => updateEmployee(editingNode.id, newEmployee)}
                disabled={!newEmployee.name || !newEmployee.position}
                className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <Check className="w-4 h-4" />
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ajout Employé */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-md transform transition-all duration-300 animate-in fade-in zoom-in">
            <div className="p-6 border-b border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {selectedManagerId ? 'Ajouter un collaborateur' : 'Ajouter un nouveau poste'}
                </h3>
                <button 
                  onClick={() => {
                    setShowAddModal(false);
                    setSelectedManagerId(null);
                    setNewEmployee({ name: "", position: "", department: "", email: "", avatar: "" });
                  }}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {selectedManagerId && (
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Ce nouvel employé sera rattaché directement au manager sélectionné
                </p>
              )}
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Nom complet</label>
                <input 
                  type="text" 
                  value={newEmployee.name}
                  onChange={(e) => setNewEmployee({...newEmployee, name: e.target.value})}
                  placeholder="Ex: Mohamed BOUGHRARA"
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Poste</label>
                <input 
                  type="text" 
                  value={newEmployee.position}
                  onChange={(e) => setNewEmployee({...newEmployee, position: e.target.value})}
                  placeholder="Ex: Développeur Full Stack"
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Département</label>
                <input 
                  type="text" 
                  value={newEmployee.department}
                  onChange={(e) => setNewEmployee({...newEmployee, department: e.target.value})}
                  placeholder="Ex: Informatique"
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Email</label>
                <input 
                  type="email" 
                  value={newEmployee.email}
                  onChange={(e) => setNewEmployee({...newEmployee, email: e.target.value})}
                  placeholder="Ex: mohamed@company.ma"
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Photo de profil</label>
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <img 
                      src={newEmployee.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${newEmployee.name || '?'}`} 
                      alt="Prévisualisation"
                      className="w-16 h-16 rounded-full ring-2 ring-slate-200 dark:ring-slate-600 object-cover"
                    />
                  </div>
                  <div className="flex-1">
                    <input 
                      type="file" 
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (ev) => {
                            setNewEmployee({...newEmployee, avatar: ev.target?.result as string});
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                      className="w-full text-sm text-slate-500 dark:text-slate-400
                        file:mr-4 file:py-2 file:px-4
                        file:rounded-lg file:border-0
                        file:text-sm file:font-medium
                        file:bg-indigo-50 dark:file:bg-indigo-900/30 file:text-indigo-700 dark:file:text-indigo-300
                        hover:file:bg-indigo-100 dark:hover:file:bg-indigo-900/50
                        cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-slate-200 dark:border-slate-700 flex gap-3 justify-end">
              <button 
                onClick={() => {
                  setShowAddModal(false);
                  setSelectedManagerId(null);
                  setNewEmployee({ name: "", position: "", department: "", email: "", avatar: "" });
                }}
                className="px-4 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                Annuler
              </button>
              <button 
                onClick={() => addEmployee(selectedManagerId, newEmployee)}
                disabled={!newEmployee.name || !newEmployee.position}
                className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-lg hover:from-indigo-700 hover:to-violet-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <Check className="w-4 h-4" />
                Ajouter
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Légende</h3>
        <div className="flex flex-wrap gap-6 text-sm text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-indigo-500" />
            <span>Direction</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-violet-500" />
            <span>Management</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-emerald-500" />
            <span>Collaborateurs</span>
          </div>
        </div>
      </div>
    </div>
  );
}