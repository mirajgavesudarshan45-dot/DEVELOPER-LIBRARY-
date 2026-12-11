import { useEffect, useState } from 'react';
import Editor from '@monaco-editor/react';
import JSZip from 'jszip';
import { Download, FilePlus, FolderPlus, History, Save, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useWorkspace } from '../../context/WorkspaceContext.tsx';
import type { ProjectRecord } from '../../types/katta.ts';

export function ProjectsView() {
  const { user, setAuthModalOpen } = useAuth();
  const { theme } = useWorkspace();

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('fullstack');
  const [activeFile, setActiveFile] = useState('');
  const [files, setFiles] = useState<Record<string, string>>({});
  const [docsMarkdown, setDocsMarkdown] = useState('');
  const [githubRepo, setGithubRepo] = useState('');
  const [progress, setProgress] = useState(25);
  const [versions, setVersions] = useState<Array<{ id: string; label: string; created_at: string }>>([]);
  const [statusMsg, setStatusMsg] = useState('');

  const loadProjects = async () => {
    if (!user) return;
    const res = await fetch('/api/projects', { credentials: 'include' });
    if (res.ok) {
      const data = await res.json();
      setProjects(data.projects || []);
      if (!selectedId && data.projects?.length > 0) {
        selectProject(data.projects[0]);
      }
    }
  };

  useEffect(() => {
    loadProjects();
  }, [user]);

  const selectProject = (p: ProjectRecord) => {
    setSelectedId(p.id);
    setFiles(p.files || {});
    setActiveFile(Object.keys(p.files || {})[0] || '');
    setDocsMarkdown(p.docs_markdown || '');
    setGithubRepo(p.github_repo || '');
    setProgress(p.progress ?? 0);
    fetch(`/api/projects/${p.id}/versions`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { versions: [] }))
      .then((d) => setVersions(d.versions || []))
      .catch(() => {});
  };

  const handleCreateProject = async () => {
    if (!newName.trim()) return;
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
      credentials: 'include',
      body: JSON.stringify({ name: newName.trim(), type: newType }),
    });
    if (res.ok) {
      setNewName('');
      await loadProjects();
    }
  };

  const handleSaveProject = async (snapshotLabel?: string) => {
    if (!selectedId) return;
    const res = await fetch(`/api/projects/${selectedId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
      credentials: 'include',
      body: JSON.stringify({ files, docsMarkdown, githubRepo, progress, snapshotLabel }),
    });
    if (res.ok) {
      setStatusMsg(snapshotLabel ? `Saved snapshot "${snapshotLabel}"` : 'Project saved');
      setTimeout(() => setStatusMsg(''), 2500);
      loadProjects();
      const selected = projects.find((p) => p.id === selectedId);
      if (selected) selectProject({ ...selected, files, docs_markdown: docsMarkdown, github_repo: githubRepo, progress });
    }
  };

  const handleDeleteProject = async (id: string) => {
    await fetch(`/api/projects/${id}`, {
      method: 'DELETE',
      headers: { 'X-Requested-With': 'DevelopersKatta' },
      credentials: 'include',
    });
    setSelectedId('');
    setFiles({});
    loadProjects();
  };

  const handleExportZip = async () => {
    const zip = new JSZip();
    Object.entries(files).forEach(([fname, content]) => zip.file(fname, content));
    zip.file('DOCS.md', docsMarkdown);
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'katta-project.zip';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!user) {
    return (
      <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-center space-y-3">
        <h3 className="text-base font-semibold">Project Workspace Requires Sign-In</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Sign in or register an Argon2id account to create multi-file repositories, save version snapshots, and export projects.
        </p>
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
        >
          Sign In / Create Account
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New project name..."
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
          />
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F19]"
          >
            <option value="fullstack">Full-Stack</option>
            <option value="ml-pipeline">ML Pipeline</option>
            <option value="systems">Systems / C++</option>
            <option value="api-service">API Service</option>
          </select>
          <button
            type="button"
            onClick={handleCreateProject}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            Create Project
          </button>
        </div>

        {selectedId && (
          <div className="flex flex-wrap items-center gap-2">
            {statusMsg && <span className="text-xs text-emerald-400">{statusMsg}</span>}
            <button
              type="button"
              onClick={handleExportZip}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-slate-700 hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" />
              Export ZIP
            </button>
            <button
              type="button"
              onClick={() => handleSaveProject(`v${versions.length + 1}`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-blue-500/40 bg-blue-500/10 text-blue-300"
            >
              <History className="w-3.5 h-3.5" />
              Save Snapshot
            </button>
            <button
              type="button"
              onClick={() => handleSaveProject()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
            >
              <Save className="w-3.5 h-3.5" />
              Save Changes
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-3 space-y-3">
          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-2">
            <h3 className="text-xs font-semibold text-slate-400">Your Repositories ({projects.length})</h3>
            {projects.map((p) => (
              <div
                key={p.id}
                className={`flex items-center justify-between p-2.5 rounded-lg border cursor-pointer text-xs ${
                  selectedId === p.id ? 'border-violet-500 bg-violet-500/10' : 'border-slate-800'
                }`}
                onClick={() => selectProject(p)}
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{p.name}</div>
                  <div className="text-[11px] text-slate-500">{p.type} · {p.progress}%</div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteProject(p.id);
                  }}
                  className="text-slate-500 hover:text-rose-400 p-1"
                  aria-label={`Delete ${p.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {selectedId && (
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-400">Files</span>
                <button
                  type="button"
                  onClick={() => {
                    const name = `file_${Object.keys(files).length + 1}.ts`;
                    setFiles({ ...files, [name]: '// New file\n' });
                    setActiveFile(name);
                  }}
                  className="text-violet-400 inline-flex items-center gap-1"
                >
                  <FilePlus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
              {Object.keys(files).map((fname) => (
                <button
                  key={fname}
                  type="button"
                  onClick={() => setActiveFile(fname)}
                  className={`w-full text-left px-2.5 py-1.5 rounded text-xs font-mono ${
                    activeFile === fname ? 'bg-slate-800 text-white' : 'text-slate-400'
                  }`}
                >
                  {fname}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-9 space-y-4">
          {selectedId ? (
            <>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-[#111827]">
                <div className="px-4 py-2 border-b border-slate-800 bg-[#0D1320] text-xs font-mono text-slate-300">
                  {activeFile || 'Select a file'}
                </div>
                <div className="h-[340px]">
                  <Editor
                    height="100%"
                    language={activeFile.endsWith('.py') ? 'python' : activeFile.endsWith('.md') ? 'markdown' : 'typescript'}
                    theme={theme === 'dark' ? 'vs-dark' : 'light'}
                    value={files[activeFile] ?? ''}
                    onChange={(v) => setFiles({ ...files, [activeFile]: v ?? '' })}
                    options={{ minimap: { enabled: false }, fontSize: 13 }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-xs">
                <div className="space-y-2">
                  <label className="block text-slate-400">GitHub Repository Slug</label>
                  <input
                    type="text"
                    value={githubRepo}
                    onChange={(e) => setGithubRepo(e.target.value)}
                    placeholder="owner/repository"
                    className="w-full px-3 py-1.5 rounded border border-slate-700 bg-[#0B0F19] font-mono"
                  />
                  <label className="block text-slate-400 pt-2">Completion Progress: {progress}%</label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={progress}
                    onChange={(e) => setProgress(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Project Documentation (Markdown)</label>
                  <textarea
                    rows={4}
                    value={docsMarkdown}
                    onChange={(e) => setDocsMarkdown(e.target.value)}
                    className="w-full p-2.5 rounded border border-slate-700 bg-[#0B0F19] font-mono"
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-center text-xs text-slate-500">
              Create or select a project to edit files, manage versions, and write project documentation.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
