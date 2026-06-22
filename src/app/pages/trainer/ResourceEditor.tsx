import { useState, useRef, useCallback, useEffect } from "react";
import {
  X, Save, Video, File, Image, Mic, FileText,
  Presentation, FlaskConical, Upload, Play, Pause,
  Bold, Italic, Underline, AlignLeft, AlignCenter,
  AlignRight, AlignJustify, List, ListOrdered, Quote, Code,
  Heading1, Heading2, Heading3, Link2, Minus,
  Palette, Type, Eye, EyeOff, CheckCircle2,
  AlertCircle, Loader2, Trash2, ZoomIn, Volume2,
  SkipBack, SkipForward, Maximize2, Plus,
  ArrowLeft, ArrowRight, LayoutTemplate, Layers,
  Star, ChevronDown, ChevronUp, Info, Lightbulb,
  AlertTriangle, BookOpen, GripVertical, Check,
  RefreshCw, Download, Copy, Terminal, FileCode,
  Hash, Braces, Variable, Cpu, Database, Globe,
  Code2, Sparkles, Wand2, WrapText, Search,
  CircleDot, Square, Triangle
} from "lucide-react";

const API_BASE = "http://localhost:5000/api";

// ─── Types ────────────────────────────────────────────────────────────────────
export type ResourceType = "video" | "pdf" | "image" | "audio" | "text" | "presentation" | "simulation";

export interface ResourceData {
  id: string;
  title: string;
  type: ResourceType;
  content?: string;
  file_url?: string;
  file_name?: string;
  file_size?: number;
  duration_minutes?: number;
  description?: string;
  simulation_steps?: SimulationStep[];
  slides?: Slide[];
}

export interface SimulationStep {
  id: string;
  title: string;
  instruction: string;
  expected_action: string;
  hint?: string;
  image_url?: string;
  order: number;
}

export interface Slide {
  id: string;
  title: string;
  content: string;
  layout: "title" | "content" | "two-col" | "image-left" | "image-right" | "blank";
  background_color?: string;
  image_url?: string;
  order: number;
}

// ─── Code Theme Interface ───────────────────────────────────────────────────
interface CodeTheme {
  id: string;
  name: string;
  bg: string;
  text: string;
  accent: string;
  syntax: {
    keyword: string;
    string: string;
    comment: string;
    function: string;
    number: string;
    operator: string;
  };
}

// ─── Constants ───────────────────────────────────────────────────────────────
const ACCEPTED: Record<ResourceType, string> = {
  video: "video/mp4,video/webm,video/ogg,video/quicktime",
  pdf: "application/pdf",
  image: "image/jpeg,image/png,image/webp,image/gif,image/svg+xml",
  audio: "audio/mp3,audio/mpeg,audio/wav,audio/ogg,audio/m4a",
  text: "",
  presentation: "application/pdf,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation",
  simulation: "",
};

const MAX_MB: Record<ResourceType, number> = {
  video: 500, pdf: 50, image: 20, audio: 100, text: 0, presentation: 100, simulation: 0,
};

// ─── Professional Font Families ─────────────────────────────────────────────
const FONT_FAMILIES = [
  { name: "Inter (Default)", value: "Inter, system-ui, sans-serif", category: "sans" },
  { name: "JetBrains Mono", value: "'JetBrains Mono', 'Fira Code', monospace", category: "mono" },
  { name: "Fira Code", value: "'Fira Code', 'Source Code Pro', monospace", category: "mono" },
  { name: "Source Code Pro", value: "'Source Code Pro', monospace", category: "mono" },
  { name: "IBM Plex Mono", value: "'IBM Plex Mono', monospace", category: "mono" },
  { name: "Cascadia Code", value: "'Cascadia Code', monospace", category: "mono" },
  { name: "Roboto Slab", value: "'Roboto Slab', serif", category: "serif" },
  { name: "Merriweather", value: "'Merriweather', serif", category: "serif" },
  { name: "Playfair Display", value: "'Playfair Display', serif", category: "serif" },
  { name: "Lora", value: "'Lora', serif", category: "serif" },
  { name: "Nunito", value: "'Nunito', sans-serif", category: "sans" },
  { name: "Poppins", value: "'Poppins', sans-serif", category: "sans" },
  { name: "Raleway", value: "'Raleway', sans-serif", category: "sans" },
  { name: "Work Sans", value: "'Work Sans', sans-serif", category: "sans" },
];

// ─── Code Themes ─────────────────────────────────────────────────────────────
const CODE_THEMES: CodeTheme[] = [
  { 
    id: "github-dark", name: "GitHub Dark", bg: "#0d1117", text: "#c9d1d9", accent: "#58a6ff", 
    syntax: { keyword: "#ff7b72", string: "#a5d6ff", comment: "#8b949e", function: "#d2a8ff", number: "#79c0ff", operator: "#ff7b72" } 
  },
  { 
    id: "dracula", name: "Dracula", bg: "#282a36", text: "#f8f8f2", accent: "#bd93f9", 
    syntax: { keyword: "#ff79c6", string: "#f1fa8c", comment: "#6272a4", function: "#50fa7b", number: "#bd93f9", operator: "#ff79c6" } 
  },
  { 
    id: "monokai", name: "Monokai", bg: "#272822", text: "#f8f8f2", accent: "#66d9ef", 
    syntax: { keyword: "#f92672", string: "#e6db74", comment: "#75715e", function: "#a6e22e", number: "#ae81ff", operator: "#f92672" } 
  },
  { 
    id: "nord", name: "Nord", bg: "#2e3440", text: "#eceff4", accent: "#88c0d0", 
    syntax: { keyword: "#81a1c1", string: "#a3be8c", comment: "#616e88", function: "#88c0d0", number: "#b48ead", operator: "#81a1c1" } 
  },
  { 
    id: "one-dark", name: "One Dark", bg: "#282c34", text: "#abb2bf", accent: "#61afef", 
    syntax: { keyword: "#c678dd", string: "#98c379", comment: "#5c6370", function: "#61afef", number: "#d19a66", operator: "#c678dd" } 
  },
  { 
    id: "solarized-dark", name: "Solarized Dark", bg: "#002b36", text: "#839496", accent: "#268bd2", 
    syntax: { keyword: "#859900", string: "#2aa198", comment: "#586e75", function: "#268bd2", number: "#d33682", operator: "#859900" } 
  },
  { 
    id: "vscode-dark", name: "VS Code Dark", bg: "#1e1e1e", text: "#d4d4d4", accent: "#569cd6", 
    syntax: { keyword: "#569cd6", string: "#ce9178", comment: "#6a9955", function: "#dcdcaa", number: "#b5cea8", operator: "#d4d4d4" } 
  },
  { 
    id: "midnight", name: "Midnight", bg: "#0a0e14", text: "#a7b6c2", accent: "#b3f4ff", 
    syntax: { keyword: "#c792ea", string: "#c3e88d", comment: "#586e75", function: "#82aaff", number: "#f78c6c", operator: "#c792ea" } 
  },
  { 
    id: "gruvbox", name: "Gruvbox Dark", bg: "#282828", text: "#ebdbb2", accent: "#fabd2f", 
    syntax: { keyword: "#fb4934", string: "#b8bb26", comment: "#928374", function: "#fabd2f", number: "#d3869b", operator: "#fb4934" } 
  },
  { 
    id: "night-owl", name: "Night Owl", bg: "#011627", text: "#d6deeb", accent: "#82aaff", 
    syntax: { keyword: "#c792ea", string: "#ecc48d", comment: "#637777", function: "#82aaff", number: "#f78c6c", operator: "#c792ea" } 
  },
];

// ─── Helper Functions ───────────────────────────────────────────────────────
function fmtSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

// ─── Upload Zone ──────────────────────────────────────────────────────────────
function UploadZone({
  type, resource, token, onUploaded
}: {
  type: ResourceType;
  resource: ResourceData;
  token: string | null;
  onUploaded: (url: string, name: string, size: number) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const upload = useCallback(async (file: File) => {
    const maxBytes = MAX_MB[type] * 1024 * 1024;
    if (maxBytes > 0 && file.size > maxBytes) {
      setError(`Fichier trop lourd. Maximum : ${MAX_MB[type]} Mo`);
      return;
    }
    setUploading(true);
    setError(null);
    setProgress(0);

    try {
      const form = new FormData();
      form.append("file", file);
      form.append("type", type);
      form.append("resource_id", resource.id);

      const interval = setInterval(() => setProgress(p => Math.min(p + 15, 85)), 200);

      const res = await fetch(`${API_BASE}/trainer/upload`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      clearInterval(interval);
      setProgress(100);

      if (!res.ok) throw new Error("Échec de l'upload");
      const data = await res.json();
      onUploaded(data.url ?? URL.createObjectURL(file), file.name, file.size);
    } catch (e: any) {
      setError(e.message ?? "Erreur lors de l'upload");
    } finally {
      setUploading(false);
      setTimeout(() => setProgress(0), 800);
    }
  }, [type, resource.id, token, onUploaded]);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) upload(file);
  };

  const TYPE_ICONS: Record<ResourceType, any> = {
    video: Video, pdf: File, image: Image, audio: Mic,
    text: FileText, presentation: Presentation, simulation: FlaskConical
  };
  const Ic = TYPE_ICONS[type];

  if (resource.file_url) {
    return (
      <div className="flex items-center gap-3 p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-2xl">
        <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200 truncate">{resource.file_name}</p>
          <p className="text-xs text-emerald-600 dark:text-emerald-400">{resource.file_size ? fmtSize(resource.file_size) : "Fichier uploadé"}</p>
        </div>
        <button
          onClick={() => { onUploaded("", "", 0); }}
          className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-xl transition-colors"
        >
          <Trash2 className="w-4 h-4" />
        </button>
        <button
          onClick={() => inputRef.current?.click()}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-700 rounded-xl hover:bg-emerald-50 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Remplacer
        </button>
        <input ref={inputRef} type="file" accept={ACCEPTED[type]} className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) upload(f); }} />
      </div>
    );
  }

  return (
    <div>
      <div
        onClick={() => !uploading && inputRef.current?.click()}
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`relative flex flex-col items-center justify-center gap-3 p-10 border-2 border-dashed rounded-2xl cursor-pointer transition-all ${dragging
          ? "border-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 scale-[1.01]"
          : "border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-slate-50 dark:hover:bg-slate-800/50"
          }`}
      >
        {uploading ? (
          <>
            <div className="relative">
              <div className="w-14 h-14 rounded-full border-4 border-indigo-100 dark:border-indigo-900 flex items-center justify-center">
                <Loader2 className="w-7 h-7 text-indigo-600 animate-spin" />
              </div>
              <svg className="absolute inset-0 w-14 h-14 -rotate-90" viewBox="0 0 56 56">
                <circle cx="28" cy="28" r="24" fill="none" stroke="#6366f1" strokeWidth="4"
                  strokeDasharray={`${(progress / 100) * 150} 150`} strokeLinecap="round" />
              </svg>
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Upload en cours…</p>
              <p className="text-xs text-slate-400 mt-0.5">{progress}%</p>
            </div>
          </>
        ) : (
          <>
            <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
              <Ic className="w-7 h-7 text-slate-400" />
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Glissez votre fichier ici
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                ou <span className="text-indigo-600 dark:text-indigo-400 underline underline-offset-2">parcourir</span>
                {MAX_MB[type] > 0 && ` — max ${MAX_MB[type]} Mo`}
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-1.5 mt-1">
              {ACCEPTED[type].split(",").filter(Boolean).map(ext => (
                <span key={ext} className="text-[10px] bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 px-2 py-0.5 rounded-full font-mono">{ext.split("/")[1]?.toUpperCase() || ext}</span>
              ))}
            </div>
          </>
        )}
      </div>
      {error && (
        <div className="flex items-center gap-2 mt-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl">
          <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
          <p className="text-xs text-red-700 dark:text-red-300">{error}</p>
        </div>
      )}
      <input ref={inputRef} type="file" accept={ACCEPTED[type]} className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) upload(f); }} />
    </div>
  );
}

// ─── Enhanced Rich Text Editor with RTL Fix ─────────────────────────────────
function RichTextEditor({ value, onChange, placeholder }: {
  value: string; onChange: (v: string) => void; placeholder?: string;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const exec = (cmd: string, val?: string) => {
    document.execCommand(cmd, false, val);
    editorRef.current?.focus();
    setTimeout(() => onChange(editorRef.current?.innerHTML ?? ""), 10);
  };

  const insertBlock = (html: string) => {
    editorRef.current?.focus();
    document.execCommand("insertHTML", false, html);
    setTimeout(() => onChange(editorRef.current?.innerHTML ?? ""), 10);
  };

  // Fix RTL issue: ensure LTR direction
  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.style.direction = "ltr";
      editorRef.current.style.textAlign = "left";
      editorRef.current.setAttribute("dir", "ltr");
    }
  }, []);

  const TOOLBAR_GROUPS = [
    [
      { cmd: "bold", icon: Bold, title: "Gras" },
      { cmd: "italic", icon: Italic, title: "Italique" },
      { cmd: "underline", icon: Underline, title: "Souligné" },
      { cmd: "strikeThrough", icon: Minus, title: "Barré" },
    ],
    [
      { cmd: "formatBlock", val: "h1", icon: Heading1, title: "Titre 1" },
      { cmd: "formatBlock", val: "h2", icon: Heading2, title: "Titre 2" },
      { cmd: "formatBlock", val: "h3", icon: Heading3, title: "Titre 3" },
    ],
    [
      { cmd: "justifyLeft", icon: AlignLeft, title: "Gauche" },
      { cmd: "justifyCenter", icon: AlignCenter, title: "Centre" },
      { cmd: "justifyRight", icon: AlignRight, title: "Droite" },
      { cmd: "justifyFull", icon: AlignJustify, title: "Justifié" },
    ],
    [
      { cmd: "insertUnorderedList", icon: List, title: "Liste à puces" },
      { cmd: "insertOrderedList", icon: ListOrdered, title: "Liste numérotée" },
      { cmd: "formatBlock", val: "blockquote", icon: Quote, title: "Citation" },
      { cmd: "formatBlock", val: "pre", icon: Code, title: "Code" },
    ],
  ];

  const BLOCK_INSERTS = [
    {
      label: "💡 Astuce",
      html: `<div style="background:#eff6ff;border-left:4px solid #3b82f6;padding:12px 16px;border-radius:0 8px 8px 0;margin:8px 0;direction:ltr;text-align:left"><strong style="color:#1d4ed8">💡 Astuce</strong><br><span style="color:#1e40af">Contenu ici…</span></div>`
    },
    {
      label: "⚠️ Important",
      html: `<div style="background:#fffbeb;border-left:4px solid #f59e0b;padding:12px 16px;border-radius:0 8px 8px 0;margin:8px 0;direction:ltr;text-align:left"><strong style="color:#92400e">⚠️ Important</strong><br><span style="color:#78350f">Contenu ici…</span></div>`
    },
    {
      label: "🚨 Attention",
      html: `<div style="background:#fef2f2;border-left:4px solid #ef4444;padding:12px 16px;border-radius:0 8px 8px 0;margin:8px 0;direction:ltr;text-align:left"><strong style="color:#991b1b">🚨 Attention</strong><br><span style="color:#7f1d1d">Contenu ici…</span></div>`
    },
    {
      label: "✅ À retenir",
      html: `<div style="background:#f0fdf4;border-left:4px solid #22c55e;padding:12px 16px;border-radius:0 8px 8px 0;margin:8px 0;direction:ltr;text-align:left"><strong style="color:#15803d">✅ À retenir</strong><br><span style="color:#166534">Contenu ici…</span></div>`
    },
    {
      label: "📋 Définition",
      html: `<div style="background:#f5f3ff;border:1px solid #8b5cf6;padding:12px 16px;border-radius:8px;margin:8px 0;direction:ltr;text-align:left"><strong style="color:#5b21b6">📋 Définition</strong><br><span style="color:#4c1d95">Terme : définition ici…</span></div>`
    },
  ];

  const EditorComponent = (
    <div className={`border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 ${isFullscreen ? "fixed inset-0 z-50 rounded-none" : ""}`}>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1 p-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80">
        {TOOLBAR_GROUPS.map((group, gi) => (
          <div key={gi} className="flex items-center gap-0.5">
            {group.map(btn => {
              const Ic = btn.icon;
              return (
                <button
                  key={btn.cmd + (btn as any).val}
                  title={btn.title}
                  onMouseDown={e => { e.preventDefault(); exec(btn.cmd, (btn as any).val); }}
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                >
                  <Ic className="w-3.5 h-3.5" />
                </button>
              );
            })}
            {gi < TOOLBAR_GROUPS.length - 1 && (
              <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-1" />
            )}
          </div>
        ))}
        <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-1" />
        
        {/* Block inserts */}
        <div className="relative group">
          <button className="flex items-center gap-1 px-2 h-7 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 rounded-lg transition-colors">
            <Layers className="w-3.5 h-3.5" /> Blocs
          </button>
          <div className="absolute top-full left-0 mt-1 w-44 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-30 overflow-hidden opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-opacity">
            {BLOCK_INSERTS.map(b => (
              <button
                key={b.label}
                onMouseDown={e => { e.preventDefault(); insertBlock(b.html); }}
                className="w-full text-left px-3 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>
        
        <div className="ml-auto flex items-center gap-1">
          <button
            onClick={() => setIsFullscreen(f => !f)}
            className="flex items-center gap-1 px-2 h-7 text-xs font-medium text-slate-500 hover:bg-white dark:hover:bg-slate-700 hover:text-indigo-600 rounded-lg transition-colors"
            title="Plein écran"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setPreview(p => !p)}
            className={`flex items-center gap-1.5 px-2.5 h-7 text-xs font-medium rounded-lg transition-colors ${preview
              ? "bg-indigo-600 text-white"
              : "text-slate-500 hover:bg-white dark:hover:bg-slate-700 hover:text-indigo-600"
              }`}
          >
            {preview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {preview ? "Éditer" : "Aperçu"}
          </button>
        </div>
      </div>

      {/* Content area */}
      {preview ? (
        <div
          className="min-h-[280px] p-5 prose prose-sm dark:prose-invert max-w-none"
          dangerouslySetInnerHTML={{ __html: value || `<p class="text-slate-400 italic">${placeholder ?? "Aucun contenu"}</p>` }}
        />
      ) : (
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={() => onChange(editorRef.current?.innerHTML ?? "")}
          dangerouslySetInnerHTML={{ __html: value }}
          data-placeholder={placeholder ?? "Commencez à rédiger votre contenu…"}
          // 🔧 FIX RTL: Explicit LTR direction
          dir="ltr"
          style={{ direction: "ltr", textAlign: "left" }}
          className="min-h-[280px] p-5 text-sm text-slate-800 dark:text-slate-200 focus:outline-none prose prose-sm dark:prose-invert max-w-none [&:empty:before]:content-[attr(data-placeholder)] [&:empty:before]:text-slate-400 [&:empty:before]:italic"
        />
      )}
    </div>
  );

  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/95 flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-slate-700">
          <h3 className="text-white font-semibold">Éditeur plein écran</h3>
          <button
            onClick={() => setIsFullscreen(false)}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 p-4 overflow-auto">
          {EditorComponent}
        </div>
      </div>
    );
  }

  return EditorComponent;
}

// ─── Advanced Code Editor Component ─────────────────────────────────────────
interface CodeEditorProps {
  value: string;
  onChange: (v: string) => void;
  language?: string;
  placeholder?: string;
}

function AdvancedCodeEditor({ value, onChange, language = "html", placeholder }: CodeEditorProps) {
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const [theme, setTheme] = useState<CodeTheme>(CODE_THEMES[0]);
  const [fontFamily, setFontFamily] = useState(FONT_FAMILIES[1]);
  const [fontSize, setFontSize] = useState(14);
  const [lineNumbers, setLineNumbers] = useState(true);
  const [wordWrap, setWordWrap] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showThemes, setShowThemes] = useState(false);
  const [showFonts, setShowFonts] = useState(false);

  // Auto-resize textarea
  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.style.height = "auto";
      editorRef.current.style.height = editorRef.current.scrollHeight + "px";
    }
  }, [value]);

  // Sync scroll between textarea and highlight
  const handleScroll = () => {
    if (editorRef.current && highlightRef.current) {
      highlightRef.current.scrollTop = editorRef.current.scrollTop;
      highlightRef.current.scrollLeft = editorRef.current.scrollLeft;
    }
  };

  // Get line numbers
  const lines = value.split("\n");
  const lineCount = lines.length;

  // Simple syntax highlighting
  const highlightCode = (code: string, theme: CodeTheme) => {
    if (!code) return "";
    
    let highlighted = code
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    // Keywords
    const keywords = /\b(const|let|var|function|return|if|else|for|while|class|import|export|from|async|await|try|catch|throw|new|this|typeof|instanceof)\b/g;
    highlighted = highlighted.replace(keywords, `<span style="color:${theme.syntax.keyword}">$1</span>`);

    // Strings
    highlighted = highlighted.replace(/(['"`])(?:(?!\1)[^\\]|\\.)*\1/g, `<span style="color:${theme.syntax.string}">$&</span>`);

    // Comments
    highlighted = highlighted.replace(/(\/\/.*$|\/\*[\s\S]*?\*\/|#.*$)/gm, `<span style="color:${theme.syntax.comment}">$1</span>`);

    // Numbers
    highlighted = highlighted.replace(/\b(\d+\.?\d*)\b/g, `<span style="color:${theme.syntax.number}">$1</span>`);

    // Functions
    highlighted = highlighted.replace(/\b([a-zA-Z_]\w*)\s*\(/g, `<span style="color:${theme.syntax.function}">$1</span>(`);

    return highlighted;
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const EditorToolbar = (
    <div className="flex flex-wrap items-center gap-1 p-2 border-b border-slate-700 bg-slate-800/50">
      {/* Theme selector */}
      <div className="relative">
        <button
          onClick={() => { setShowThemes(!showThemes); setShowFonts(false); }}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700 rounded-lg transition-colors"
        >
          <Palette className="w-3.5 h-3.5" />
          {theme.name}
          <ChevronDown className="w-3 h-3" />
        </button>
        {showThemes && (
          <div className="absolute top-full left-0 mt-1 w-48 bg-slate-800 border border-slate-700 rounded-xl shadow-xl z-30 max-h-64 overflow-y-auto">
            {CODE_THEMES.map(t => (
              <button
                key={t.id}
                onClick={() => { setTheme(t); setShowThemes(false); }}
                className={`w-full flex items-center gap-2 px-3 py-2 text-xs text-left hover:bg-slate-700 transition-colors ${theme.id === t.id ? "bg-slate-700 text-white" : "text-slate-300"}`}
              >
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: t.accent }} />
                {t.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Font selector */}
      <div className="relative">
        <button
          onClick={() => { setShowFonts(!showFonts); setShowThemes(false); }}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700 rounded-lg transition-colors"
        >
          <Type className="w-3.5 h-3.5" />
          Police
          <ChevronDown className="w-3 h-3" />
        </button>
        {showFonts && (
          <div className="absolute top-full left-0 mt-1 w-56 bg-slate-800 border border-slate-700 rounded-xl shadow-xl z-30 max-h-64 overflow-y-auto">
            {FONT_FAMILIES.map(f => (
              <button
                key={f.value}
                onClick={() => { setFontFamily(f); setShowFonts(false); }}
                className={`w-full flex items-center gap-2 px-3 py-2 text-xs text-left hover:bg-slate-700 transition-colors ${fontFamily.value === f.value ? "bg-slate-700 text-white" : "text-slate-300"}`}
                style={{ fontFamily: f.value }}
              >
                {f.name}
                <span className="ml-auto text-[10px] text-slate-500">{f.category}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="w-px h-5 bg-slate-600 mx-1" />

      {/* Font size */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => setFontSize(s => Math.max(10, s - 1))}
          className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors"
        >
          <Minus className="w-3 h-3" />
        </button>
        <span className="text-xs text-slate-400 w-8 text-center">{fontSize}px</span>
        <button
          onClick={() => setFontSize(s => Math.min(24, s + 1))}
          className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors"
        >
          <Plus className="w-3 h-3" />
        </button>
      </div>

      <div className="w-px h-5 bg-slate-600 mx-1" />

      {/* Toggle options */}
      <button
        onClick={() => setLineNumbers(!lineNumbers)}
        className={`flex items-center gap-1.5 px-2 py-1.5 text-xs rounded-lg transition-colors ${lineNumbers ? "bg-indigo-600 text-white" : "text-slate-400 hover:bg-slate-700"}`}
        title="Numéros de ligne"
      >
        <Hash className="w-3.5 h-3.5" />
      </button>
      
      <button
        onClick={() => setWordWrap(!wordWrap)}
        className={`flex items-center gap-1.5 px-2 py-1.5 text-xs rounded-lg transition-colors ${wordWrap ? "bg-indigo-600 text-white" : "text-slate-400 hover:bg-slate-700"}`}
        title="Retour à la ligne"
      >
        <WrapText className="w-3.5 h-3.5" />
      </button>

      <div className="ml-auto flex items-center gap-1">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Rechercher..."
            className="pl-7 pr-2 py-1.5 text-xs bg-slate-800 border border-slate-600 rounded-lg text-slate-300 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 w-32"
          />
        </div>

        <button
          onClick={copyToClipboard}
          className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors"
          title="Copier"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => setIsFullscreen(f => !f)}
          className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors"
          title="Plein écran"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  const EditorContent = (
    <div 
      className={`relative font-mono rounded-xl overflow-hidden border border-slate-700 ${isFullscreen ? "fixed inset-0 z-50 rounded-none" : ""}`}
      style={{ backgroundColor: theme.bg }}
    >
      {EditorToolbar}
      
      <div className="relative flex" style={{ minHeight: "300px" }}>
        {/* Line numbers */}
        {lineNumbers && (
          <div 
            className="flex-shrink-0 py-3 px-2 text-right select-none border-r border-slate-700"
            style={{ 
              fontFamily: fontFamily.value, 
              fontSize: `${fontSize}px`,
              color: theme.text,
              opacity: 0.5,
              minWidth: "3rem"
            }}
          >
            {Array.from({ length: Math.max(lineCount, 20) }, (_, i) => (
              <div key={i} className="leading-6">{i + 1}</div>
            ))}
          </div>
        )}

        {/* Code area */}
        <div className="flex-1 relative">
          {/* Syntax highlighting layer */}
          <div
            ref={highlightRef}
            className="absolute inset-0 p-3 overflow-auto pointer-events-none"
            style={{ 
              fontFamily: fontFamily.value, 
              fontSize: `${fontSize}px`,
              lineHeight: "1.5"
            }}
            aria-hidden="true"
          >
            <pre 
              className="whitespace-pre-wrap"
              style={{ 
                color: theme.text,
                whiteSpace: wordWrap ? "pre-wrap" : "pre",
                margin: 0
              }}
              dangerouslySetInnerHTML={{ 
                __html: highlightCode(value || placeholder || "", theme) + "\n" 
              }}
            />
          </div>

          {/* Editable textarea */}
          <textarea
            ref={editorRef}
            value={value}
            onChange={e => onChange(e.target.value)}
            onScroll={handleScroll}
            placeholder={placeholder || "Commencez à coder..."}
            spellCheck={false}
            className="absolute inset-0 w-full h-full p-3 bg-transparent resize-none focus:outline-none"
            style={{ 
              fontFamily: fontFamily.value, 
              fontSize: `${fontSize}px`,
              color: "transparent",
              caretColor: theme.accent,
              lineHeight: "1.5",
              whiteSpace: wordWrap ? "pre-wrap" : "pre",
              overflow: wordWrap ? "auto" : "scroll"
            }}
          />
        </div>
      </div>

      {/* Status bar */}
      <div className="flex items-center justify-between px-3 py-1.5 border-t border-slate-700 bg-slate-800/30 text-xs text-slate-500">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <Terminal className="w-3 h-3" />
            {language.toUpperCase()}
          </span>
          <span>{lineCount} lignes</span>
          <span>{value.length} caractères</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1">
            <CircleDot className="w-3 h-3" style={{ color: theme.accent }} />
            {theme.name}
          </span>
        </div>
      </div>
    </div>
  );

  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col">
        <div className="flex items-center justify-between p-3 border-b border-slate-800">
          <h3 className="text-white font-semibold flex items-center gap-2">
            <Code2 className="w-5 h-5" />
            Éditeur de code - {language.toUpperCase()}
          </h3>
          <button
            onClick={() => setIsFullscreen(false)}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 p-4 overflow-hidden">
          {EditorContent}
        </div>
      </div>
    );
  }

  return EditorContent;
}

// ─── Video Preview ────────────────────────────────────────────────────────────
function VideoPreview({ url, name }: { url: string; name?: string }) {
  if (!url) return null;
  return (
    <div className="rounded-2xl overflow-hidden bg-black border border-slate-200 dark:border-slate-700 shadow-lg">
      <video controls className="w-full max-h-80 object-contain">
        <source src={url} />
        Votre navigateur ne supporte pas la lecture vidéo.
      </video>
      {name && (
        <div className="flex items-center gap-2 px-4 py-2.5 bg-slate-900">
          <Video className="w-4 h-4 text-slate-400" />
          <span className="text-sm text-slate-300 truncate">{name}</span>
        </div>
      )}
    </div>
  );
}

// ─── Audio Preview ────────────────────────────────────────────────────────────
function AudioPreview({ url, name }: { url: string; name?: string }) {
  if (!url) return null;
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-gradient-to-r from-slate-900 to-slate-800 p-5">
      <div className="flex items-center gap-4 mb-4">
        <div className="w-12 h-12 rounded-xl bg-pink-500/20 border border-pink-500/30 flex items-center justify-center">
          <Mic className="w-6 h-6 text-pink-400" />
        </div>
        <div>
          <p className="font-semibold text-white text-sm truncate">{name ?? "Fichier audio"}</p>
          <p className="text-xs text-slate-400 mt-0.5">Piste audio</p>
        </div>
      </div>
      <audio controls className="w-full h-10" style={{ colorScheme: "dark" }}>
        <source src={url} />
      </audio>
    </div>
  );
}

// ─── Image Preview ────────────────────────────────────────────────────────────
function ImagePreview({ url, name }: { url: string; name?: string }) {
  const [zoom, setZoom] = useState(false);
  if (!url) return null;
  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 group">
      <img src={url} alt={name ?? "Image"} className="w-full max-h-72 object-contain" />
      <button
        onClick={() => setZoom(true)}
        className="absolute top-3 right-3 p-2 bg-black/50 text-white rounded-xl opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <ZoomIn className="w-4 h-4" />
      </button>
      {name && (
        <div className="px-4 py-2 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700">
          <p className="text-xs text-slate-500 truncate">{name}</p>
        </div>
      )}
      {zoom && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4" onClick={() => setZoom(false)}>
          <img src={url} alt={name} className="max-w-full max-h-full rounded-xl object-contain" />
          <button className="absolute top-4 right-4 p-2 bg-white/10 text-white rounded-xl hover:bg-white/20">
            <X className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
  );
}

// ─── PDF Preview ──────────────────────────────────────────────────────────────
function PDFPreview({ url, name }: { url: string; name?: string }) {
  if (!url) return null;
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-2">
          <File className="w-4 h-4 text-emerald-600" />
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300 truncate max-w-[200px]">{name ?? "Document PDF"}</span>
        </div>
        <a href={url} target="_blank" rel="noreferrer"
          className="flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
          <Download className="w-3.5 h-3.5" /> Télécharger
        </a>
      </div>
      <iframe src={`${url}#toolbar=0`} className="w-full h-80" title={name ?? "PDF"} />
    </div>
  );
}

// ─── Slide Editor ─────────────────────────────────────────────────────────────
const SLIDE_LAYOUTS: { id: Slide["layout"]; label: string; preview: string }[] = [
  { id: "title", label: "Titre", preview: "⬜" },
  { id: "content", label: "Contenu", preview: "📝" },
  { id: "two-col", label: "2 colonnes", preview: "⬜⬜" },
  { id: "image-left", label: "Image à gauche", preview: "🖼📝" },
  { id: "image-right", label: "Image à droite", preview: "📝🖼" },
  { id: "blank", label: "Vierge", preview: "◻" },
];

const SLIDE_BG = [
  "#ffffff", "#1e293b", "#1e1b4b", "#0f172a",
  "#14532d", "#450a0a", "#78350f", "#f0fdf4",
  "#eff6ff", "#fdf4ff",
];

function SlideEditor({ slides, onChange, token, resourceId }: {
  slides: Slide[];
  onChange: (slides: Slide[]) => void;
  token: string | null;
  resourceId: string;
}) {
  const [current, setCurrent] = useState(0);
  const slide = slides[current];

  const addSlide = () => {
    const s: Slide = {
      id: uid(), title: "Nouvelle diapositive", content: "", layout: "content",
      background_color: "#ffffff", order: slides.length,
    };
    onChange([...slides, s]);
    setCurrent(slides.length);
  };

  const updateSlide = (field: keyof Slide, value: any) => {
    onChange(slides.map((s, i) => i === current ? { ...s, [field]: value } : s));
  };

  const deleteSlide = (idx: number) => {
    const next = slides.filter((_, i) => i !== idx);
    onChange(next);
    setCurrent(Math.min(current, next.length - 1));
  };

  const uploadSlideImage = useCallback(async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    form.append("type", "image");
    try {
      const res = await fetch(`${API_BASE}/trainer/upload`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      const data = await res.json();
      updateSlide("image_url", data.url ?? URL.createObjectURL(file));
    } catch { /* ignore */ }
  }, [current, slides, onChange, token]);

  if (slides.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-12 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl">
        <Presentation className="w-12 h-12 text-slate-300" />
        <p className="text-sm text-slate-500">Aucune diapositive. Commencez votre présentation.</p>
        <button onClick={addSlide}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors">
          <Plus className="w-4 h-4" /> Créer la première diapositive
        </button>
      </div>
    );
  }

  return (
    <div className="grid lg:grid-cols-3 gap-4">
      {/* Slide thumbnails */}
      <div className="space-y-2">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{slides.length} diapositive{slides.length > 1 ? "s" : ""}</span>
          <button onClick={addSlide}
            className="flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 font-medium">
            <Plus className="w-3.5 h-3.5" /> Ajouter
          </button>
        </div>
        <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
          {slides.map((s, i) => (
            <div
              key={s.id}
              onClick={() => setCurrent(i)}
              className={`group relative flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-all ${i === current
                ? "border-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 ring-1 ring-indigo-300"
                : "border-slate-200 dark:border-slate-700 hover:border-slate-300 bg-white dark:bg-slate-800"
                }`}
            >
              <div className="w-8 h-6 rounded flex items-center justify-center text-[10px] font-bold text-slate-500 bg-slate-100 dark:bg-slate-700 flex-shrink-0">{i + 1}</div>
              <p className="flex-1 text-xs font-medium text-slate-700 dark:text-slate-200 truncate">{s.title || "Sans titre"}</p>
              <button
                onClick={e => { e.stopPropagation(); deleteSlide(i); }}
                className="opacity-0 group-hover:opacity-100 p-1 text-red-400 hover:text-red-600 rounded-lg transition-all"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
        <div className="flex gap-2 pt-2">
          <button onClick={() => setCurrent(c => Math.max(0, c - 1))} disabled={current === 0}
            className="flex-1 flex items-center justify-center gap-1 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-xl text-slate-500 hover:text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" /> Préc.
          </button>
          <button onClick={() => setCurrent(c => Math.min(slides.length - 1, c + 1))} disabled={current === slides.length - 1}
            className="flex-1 flex items-center justify-center gap-1 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-xl text-slate-500 hover:text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
            Suiv. <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Slide editor panel */}
      {slide && (
        <div className="lg:col-span-2 space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Mise en page</label>
              <div className="flex flex-wrap gap-1.5">
                {SLIDE_LAYOUTS.map(l => (
                  <button key={l.id} onClick={() => updateSlide("layout", l.id)}
                    title={l.label}
                    className={`flex flex-col items-center gap-0.5 px-2.5 py-2 rounded-xl border text-xs transition-all ${slide.layout === l.id
                      ? "bg-indigo-600 border-indigo-600 text-white"
                      : "border-slate-200 dark:border-slate-700 text-slate-500 hover:border-slate-300"
                      }`}>
                    <span className="text-sm">{l.preview}</span>
                    <span className="text-[9px] whitespace-nowrap">{l.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Fond</label>
              <div className="flex flex-wrap gap-2">
                {SLIDE_BG.map(bg => (
                  <button key={bg} onClick={() => updateSlide("background_color", bg)}
                    style={{ backgroundColor: bg }}
                    className={`w-7 h-7 rounded-lg border-2 transition-all ${slide.background_color === bg ? "border-indigo-500 scale-110" : "border-transparent hover:border-slate-400"}`} />
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Titre de la diapositive</label>
            <input type="text" value={slide.title}
              onChange={e => updateSlide("title", e.target.value)}
              placeholder="Titre…"
              className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {slide.layout !== "blank" && (
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Contenu</label>
              <RichTextEditor value={slide.content} onChange={v => updateSlide("content", v)} placeholder="Contenu de la diapositive…" />
            </div>
          )}

          {(slide.layout === "image-left" || slide.layout === "image-right") && (
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Image de la diapositive</label>
              {slide.image_url ? (
                <div className="flex items-center gap-3 p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl">
                  <img src={slide.image_url} alt="" className="w-16 h-12 rounded-lg object-cover" />
                  <div className="flex-1">
                    <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">Image chargée</p>
                  </div>
                  <button onClick={() => updateSlide("image_url", undefined)} className="text-red-400 hover:text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="flex items-center gap-3 p-4 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl cursor-pointer hover:border-indigo-300 transition-colors">
                  <Image className="w-5 h-5 text-slate-400" />
                  <span className="text-sm text-slate-500">Cliquer pour uploader une image</span>
                  <input type="file" accept="image/*" className="hidden"
                    onChange={e => { const f = e.target.files?.[0]; if (f) uploadSlideImage(f); }} />
                </label>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Aperçu</label>
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 aspect-video flex"
              style={{ backgroundColor: slide.background_color ?? "#ffffff" }}>
              <div className="flex-1 p-8 flex flex-col justify-center">
                <p className={`text-2xl font-bold mb-4 ${slide.background_color === "#1e293b" || slide.background_color === "#0f172a" || slide.background_color === "#1e1b4b" ? "text-white" : "text-slate-900"}`}>
                  {slide.title || "Titre"}
                </p>
                <div
                  className={`text-sm leading-relaxed ${slide.background_color === "#1e293b" || slide.background_color === "#0f172a" ? "text-slate-300" : "text-slate-700"}`}
                  dangerouslySetInnerHTML={{ __html: slide.content || "<p class='text-slate-400 italic'>Contenu ici…</p>" }}
                />
              </div>
              {slide.image_url && (slide.layout === "image-left" || slide.layout === "image-right") && (
                <div className={`w-2/5 ${slide.layout === "image-left" ? "order-first" : ""}`}>
                  <img src={slide.image_url} alt="" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Simulation Builder ───────────────────────────────────────────────────────
function SimulationBuilder({ steps, onChange, token }: {
  steps: SimulationStep[];
  onChange: (s: SimulationStep[]) => void;
  token: string | null;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);

  const addStep = () => {
    const s: SimulationStep = {
      id: uid(), title: "", instruction: "", expected_action: "", hint: "", order: steps.length
    };
    onChange([...steps, s]);
    setExpanded(s.id);
  };

  const updateStep = (id: string, field: keyof SimulationStep, value: any) => {
    onChange(steps.map(s => s.id === id ? { ...s, [field]: value } : s));
  };

  const deleteStep = (id: string) => {
    onChange(steps.filter(s => s.id !== id));
    if (expanded === id) setExpanded(null);
  };

  const uploadStepImage = async (id: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    form.append("type", "image");
    try {
      const res = await fetch(`${API_BASE}/trainer/upload`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: form,
      });
      const data = await res.json();
      updateStep(id, "image_url", data.url ?? URL.createObjectURL(file));
    } catch { /* ignore */ }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Étapes de la simulation</p>
          <p className="text-xs text-slate-400 mt-0.5">Guidez l'apprenant étape par étape dans un scénario pratique</p>
        </div>
        <button onClick={addStep}
          className="flex items-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-sm font-semibold transition-colors">
          <Plus className="w-4 h-4" /> Ajouter une étape
        </button>
      </div>

      {steps.length === 0 && (
        <div className="py-12 text-center border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl">
          <FlaskConical className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500 mb-3">Créez des étapes pour votre scénario interactif</p>
          <button onClick={addStep}
            className="inline-flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-xl text-sm font-semibold hover:bg-teal-700 transition-colors">
            <Plus className="w-4 h-4" /> Première étape
          </button>
        </div>
      )}

      {steps.map((step, idx) => (
        <div key={step.id} className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden bg-white dark:bg-slate-800/50">
          <div
            className="flex items-center gap-3 px-4 py-3 bg-slate-50 dark:bg-slate-800 cursor-pointer"
            onClick={() => setExpanded(expanded === step.id ? null : step.id)}
          >
            <GripVertical className="w-4 h-4 text-slate-300 flex-shrink-0" />
            <div className="w-7 h-7 rounded-full bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center justify-center flex-shrink-0">
              {idx + 1}
            </div>
            <p className="flex-1 text-sm font-medium text-slate-800 dark:text-white truncate">
              {step.title || <span className="text-slate-400 italic">Étape sans titre</span>}
            </p>
            {step.hint && <div title="Indice disponible"><Lightbulb className="w-3.5 h-3.5 text-amber-400" /></div>}
            {step.image_url && <div title="Capture d'écran"><Image className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" /></div>}
            {expanded === step.id ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
            <button onClick={e => { e.stopPropagation(); deleteStep(step.id); }}
              className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors flex-shrink-0">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {expanded === step.id && (
            <div className="p-4 grid sm:grid-cols-2 gap-4 border-t border-slate-100 dark:border-slate-700">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Titre de l'étape</label>
                <input type="text" value={step.title}
                  onChange={e => updateStep(step.id, "title", e.target.value)}
                  placeholder="Ex: Cliquer sur le menu Fichier…"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Action attendue</label>
                <input type="text" value={step.expected_action}
                  onChange={e => updateStep(step.id, "expected_action", e.target.value)}
                  placeholder="Ex: Clic sur Fichier > Nouveau…"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Instruction pour l'apprenant</label>
                <textarea value={step.instruction}
                  onChange={e => updateStep(step.id, "instruction", e.target.value)}
                  placeholder="Expliquez ce que l'apprenant doit faire…"
                  rows={3}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                  <span className="flex items-center gap-1"><Lightbulb className="w-3 h-3 text-amber-400" /> Indice (optionnel)</span>
                </label>
                <input type="text" value={step.hint ?? ""}
                  onChange={e => updateStep(step.id, "hint", e.target.value)}
                  placeholder="Conseil affiché si l'apprenant est bloqué…"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Capture d'écran (optionnel)</label>
                {step.image_url ? (
                  <div className="flex items-center gap-2 p-2 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
                    <img src={step.image_url} alt="" className="w-12 h-9 object-cover rounded-lg" />
                    <p className="flex-1 text-xs text-blue-700 dark:text-blue-300">Image chargée</p>
                    <button onClick={() => updateStep(step.id, "image_url", undefined)}
                      className="text-red-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ) : (
                  <label className="flex items-center gap-2 p-2.5 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl cursor-pointer hover:border-blue-300 transition-colors">
                    <Image className="w-4 h-4 text-slate-400" />
                    <span className="text-xs text-slate-500">Uploader une capture</span>
                    <input type="file" accept="image/*" className="hidden"
                      onChange={e => { const f = e.target.files?.[0]; if (f) uploadStepImage(step.id, f); }} />
                  </label>
                )}
              </div>
            </div>
          )}
        </div>
      ))}

      {steps.length > 0 && (
        <button onClick={addStep}
          className="w-full flex items-center justify-center gap-2 py-3 border-2 border-dashed border-teal-200 dark:border-teal-800 rounded-2xl text-sm text-teal-600 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-900/20 transition-colors">
          <Plus className="w-4 h-4" /> Ajouter une étape
        </button>
      )}
    </div>
  );
}

// ─── MAIN ResourceEditor ──────────────────────────────────────────────────────
export default function ResourceEditor({
  resource: initialResource,
  onSave,
  onClose,
  token,
}: {
  resource: ResourceData;
  onSave: (updated: ResourceData) => void;
  onClose: () => void;
  token: string | null;
}) {
  const [resource, setResource] = useState<ResourceData>(() => ({
    ...initialResource,
    slides: initialResource.slides ?? [],
    simulation_steps: initialResource.simulation_steps ?? [],
  }));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [activeTab, setActiveTab] = useState<"editor" | "code">("editor");

  const update = (field: keyof ResourceData, value: any) => {
    setResource(prev => ({ ...prev, [field]: value }));
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true);
    await new Promise(r => setTimeout(r, 400));
    onSave(resource);
    setSaved(true);
    setSaving(false);
  };

  const TYPE_CFG: Record<ResourceType, { label: string; icon: any; gradient: string; desc: string }> = {
    video: { label: "Vidéo", icon: Video, gradient: "from-red-500 to-rose-600", desc: "Enregistrement ou cours filmé" },
    pdf: { label: "Document PDF", icon: File, gradient: "from-emerald-500 to-teal-600", desc: "Support de cours téléchargeable" },
    image: { label: "Image", icon: Image, gradient: "from-amber-500 to-orange-500", desc: "Visuel, schéma ou infographie" },
    audio: { label: "Audio", icon: Mic, gradient: "from-pink-500 to-rose-500", desc: "Podcast ou enregistrement sonore" },
    text: { label: "Contenu texte", icon: FileText, gradient: "from-slate-600 to-slate-700", desc: "Cours rédigé avec mise en forme riche" },
    presentation: { label: "Présentation", icon: Presentation, gradient: "from-orange-500 to-amber-500", desc: "Diaporama avec diapositives" },
    simulation: { label: "Simulation", icon: FlaskConical, gradient: "from-teal-500 to-cyan-600", desc: "Scénario interactif étape par étape" },
  };
  const cfg = TYPE_CFG[resource.type];
  const Ic = cfg.icon;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-5xl max-h-[95vh] bg-white dark:bg-slate-900 rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 dark:border-slate-700">

        {/* Header */}
        <div className={`flex items-center gap-4 px-6 py-4 bg-gradient-to-r ${cfg.gradient} flex-shrink-0`}>
          <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
            <Ic className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <input
              type="text"
              value={resource.title}
              onChange={e => update("title", e.target.value)}
              placeholder="Titre de la ressource…"
              className="w-full text-lg font-bold text-white bg-transparent border-none focus:outline-none placeholder:text-white/50"
            />
            <p className="text-white/60 text-xs mt-0.5">{cfg.label} · {cfg.desc}</p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={handleSave}
              disabled={saving}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${saved
                ? "bg-white/20 text-white"
                : "bg-white text-slate-900 hover:bg-white/90"
                }`}
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              {saving ? "Sauvegarde…" : saved ? "Sauvegardé" : "Sauvegarder"}
            </button>
            <button onClick={onClose} className="p-2 text-white/60 hover:text-white hover:bg-white/10 rounded-xl transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">

          {/* Common: description + duration */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Description courte</label>
              <textarea
                value={resource.description ?? ""}
                onChange={e => update("description", e.target.value)}
                placeholder="Résumé du contenu pour l'apprenant…"
                rows={2}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Durée estimée (min)</label>
              <input
                type="number"
                value={resource.duration_minutes ?? ""}
                onChange={e => update("duration_minutes", e.target.value ? Number(e.target.value) : undefined)}
                placeholder="—"
                min={1}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-center font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* ── VIDEO ─────────────────────────────────────────────────────── */}
          {resource.type === "video" && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Fichier vidéo</label>
                <UploadZone type="video" resource={resource} token={token}
                  onUploaded={(url, name, size) => {
                    update("file_url", url || undefined);
                    update("file_name", name || undefined);
                    update("file_size", size || undefined);
                  }} />
              </div>
              {resource.file_url && <VideoPreview url={resource.file_url} name={resource.file_name} />}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Notes pédagogiques</label>
                <RichTextEditor value={resource.content ?? ""} onChange={v => update("content", v)} placeholder="Transcription, résumé, points clés…" />
              </div>
            </div>
          )}

          {/* ── PDF ───────────────────────────────────────────────────────── */}
          {resource.type === "pdf" && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Fichier PDF</label>
                <UploadZone type="pdf" resource={resource} token={token}
                  onUploaded={(url, name, size) => {
                    update("file_url", url || undefined);
                    update("file_name", name || undefined);
                    update("file_size", size || undefined);
                  }} />
              </div>
              {resource.file_url && <PDFPreview url={resource.file_url} name={resource.file_name} />}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Résumé du document</label>
                <RichTextEditor value={resource.content ?? ""} onChange={v => update("content", v)} placeholder="Décrivez le contenu du document, ses objectifs…" />
              </div>
            </div>
          )}

          {/* ── IMAGE ─────────────────────────────────────────────────────── */}
          {resource.type === "image" && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Fichier image</label>
                <UploadZone type="image" resource={resource} token={token}
                  onUploaded={(url, name, size) => {
                    update("file_url", url || undefined);
                    update("file_name", name || undefined);
                    update("file_size", size || undefined);
                  }} />
              </div>
              {resource.file_url && <ImagePreview url={resource.file_url} name={resource.file_name} />}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Légende et explication</label>
                <RichTextEditor value={resource.content ?? ""} onChange={v => update("content", v)} placeholder="Décrivez l'image, expliquez le schéma…" />
              </div>
            </div>
          )}

          {/* ── AUDIO ─────────────────────────────────────────────────────── */}
          {resource.type === "audio" && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Fichier audio</label>
                <UploadZone type="audio" resource={resource} token={token}
                  onUploaded={(url, name, size) => {
                    update("file_url", url || undefined);
                    update("file_name", name || undefined);
                    update("file_size", size || undefined);
                  }} />
              </div>
              {resource.file_url && <AudioPreview url={resource.file_url} name={resource.file_name} />}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Transcription / Notes</label>
                <RichTextEditor value={resource.content ?? ""} onChange={v => update("content", v)} placeholder="Transcription de l'audio, points clés abordés…" />
              </div>
            </div>
          )}

          {/* ── TEXT ──────────────────────────────────────────────────────── */}
          {resource.type === "text" && (
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-4 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-2xl">
                <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-indigo-800 dark:text-indigo-200">Éditeur de contenu riche</p>
                  <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-0.5">Rédigez votre cours directement ici. Utilisez les blocs pédagogiques pour mettre en valeur les informations importantes.</p>
                </div>
              </div>
              
              {/* Toggle between Editor and Code view */}
              <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-700">
                <button
                  onClick={() => setActiveTab("editor")}
                  className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${activeTab === "editor"
                    ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                    : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                    }`}
                >
                  <Type className="w-4 h-4" /> Éditeur Visuel
                </button>
                <button
                  onClick={() => setActiveTab("code")}
                  className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${activeTab === "code"
                    ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                    : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                    }`}
                >
                  <Code2 className="w-4 h-4" /> Éditeur de Code
                </button>
              </div>

              {activeTab === "editor" ? (
                <RichTextEditor
                  value={resource.content ?? ""}
                  onChange={v => update("content", v)}
                  placeholder="Commencez à rédiger votre cours…"
                />
              ) : (
                <AdvancedCodeEditor
                  value={resource.content ?? ""}
                  onChange={v => update("content", v)}
                  language="html"
                  placeholder="<!DOCTYPE html>\n<html>\n<head>\n  <title>Votre cours</title>\n</head>\n<body>\n  <h1>Titre du cours</h1>\n  <p>Contenu HTML personnalisé...</p>\n</body>\n</html>"
                />
              )}
            </div>
          )}

          {/* ── PRESENTATION ──────────────────────────────────────────────── */}
          {resource.type === "presentation" && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-2xl">
                <Presentation className="w-5 h-5 text-orange-600 dark:text-orange-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-orange-800 dark:text-orange-200">Créateur de diaporama</p>
                  <p className="text-xs text-orange-600 dark:text-orange-400 mt-0.5">Créez vos diapositives directement — ou uploadez un fichier PPTX/PDF existant.</p>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Uploader un fichier existant (PPTX / PDF)</label>
                <UploadZone type="presentation" resource={resource} token={token}
                  onUploaded={(url, name, size) => {
                    update("file_url", url || undefined);
                    update("file_name", name || undefined);
                    update("file_size", size || undefined);
                  }} />
              </div>
              {!resource.file_url && (
                <>
                  <div className="flex items-center gap-4">
                    <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">ou créez vos diapositives</span>
                    <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
                  </div>
                  <SlideEditor
                    slides={resource.slides ?? []}
                    onChange={slides => update("slides", slides)}
                    token={token}
                    resourceId={resource.id}
                  />
                </>
              )}
            </div>
          )}

          {/* ── SIMULATION ────────────────────────────────────────────────── */}
          {resource.type === "simulation" && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 bg-teal-50 dark:bg-teal-900/20 border border-teal-200 dark:border-teal-800 rounded-2xl">
                <FlaskConical className="w-5 h-5 text-teal-600 dark:text-teal-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-teal-800 dark:text-teal-200">Constructeur de simulation</p>
                  <p className="text-xs text-teal-600 dark:text-teal-400 mt-0.5">Créez un scénario pratique guidé. Chaque étape décrit une action à réaliser avec une capture d'écran et un indice optionnel.</p>
                </div>
              </div>
              <SimulationBuilder
                steps={resource.simulation_steps ?? []}
                onChange={steps => update("simulation_steps", steps)}
                token={token}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
