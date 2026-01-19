'use client';

import { usePatternStore } from '@/lib/store';
import { ProjectMeta } from '@/lib/types';
import { useState, useRef, useEffect, useMemo } from 'react';
import { Plus, FolderOpen, Trash2, Copy, MoreVertical } from 'lucide-react';

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return 'Today';
  } else if (diffDays === 1) {
    return 'Yesterday';
  } else if (diffDays < 7) {
    return `${diffDays} days ago`;
  } else {
    return date.toLocaleDateString();
  }
}

interface ProjectCardProps {
  project: ProjectMeta;
  onOpen: () => void;
  onRename: (name: string) => void;
  onDelete: () => void;
  onDuplicate: () => void;
}

function ProjectCard({ project, onOpen, onRename, onDelete, onDuplicate }: ProjectCardProps) {
  const [isRenaming, setIsRenaming] = useState(false);
  const [editName, setEditName] = useState(project.name);
  const [showMenu, setShowMenu] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isRenaming && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isRenaming]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    };
    if (showMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showMenu]);

  const handleSaveRename = () => {
    const trimmed = editName.trim();
    if (trimmed && trimmed !== project.name) {
      onRename(trimmed);
    } else {
      setEditName(project.name);
    }
    setIsRenaming(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSaveRename();
    } else if (e.key === 'Escape') {
      setEditName(project.name);
      setIsRenaming(false);
    }
  };

  return (
    <div
      className="group relative rounded-xl p-4 cursor-pointer transition-all duration-200"
      style={{
        background: 'linear-gradient(135deg, rgba(25, 35, 55, 0.8), rgba(20, 28, 45, 0.6))',
        border: '1px solid rgba(100, 140, 200, 0.15)',
      }}
      onClick={() => !isRenaming && onOpen()}
      onDoubleClick={() => {
        if (!isRenaming) {
          setIsRenaming(true);
        }
      }}
    >
      {/* Menu button */}
      <div className="absolute top-2 right-2">
        <button
          onClick={(e) => {
            e.stopPropagation();
            setShowMenu(!showMenu);
          }}
          className="p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
          style={{
            background: 'rgba(100, 140, 200, 0.15)',
          }}
        >
          <MoreVertical className="w-4 h-4" style={{ color: 'rgba(180, 200, 230, 0.8)' }} />
        </button>

        {/* Dropdown menu */}
        {showMenu && (
          <div
            ref={menuRef}
            className="absolute right-0 top-8 rounded-lg shadow-xl py-1 z-10 min-w-[140px]"
            style={{
              background: 'linear-gradient(135deg, #1a2435, #161e2d)',
              border: '1px solid rgba(100, 140, 200, 0.2)',
            }}
          >
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowMenu(false);
                onOpen();
              }}
              className="w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-white/5 transition-colors"
              style={{ color: 'rgba(200, 215, 240, 0.9)' }}
            >
              <FolderOpen className="w-4 h-4" />
              Open
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowMenu(false);
                setIsRenaming(true);
              }}
              className="w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-white/5 transition-colors"
              style={{ color: 'rgba(200, 215, 240, 0.9)' }}
            >
              <span className="w-4 h-4 flex items-center justify-center text-xs">Aa</span>
              Rename
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowMenu(false);
                onDuplicate();
              }}
              className="w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-white/5 transition-colors"
              style={{ color: 'rgba(200, 215, 240, 0.9)' }}
            >
              <Copy className="w-4 h-4" />
              Duplicate
            </button>
            <div className="my-1 border-t" style={{ borderColor: 'rgba(100, 140, 200, 0.1)' }} />
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowMenu(false);
                if (confirm(`Delete "${project.name}"? This cannot be undone.`)) {
                  onDelete();
                }
              }}
              className="w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-white/5 transition-colors"
              style={{ color: 'hsl(0, 70%, 65%)' }}
            >
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
          </div>
        )}
      </div>

      {/* Project icon */}
      <div
        className="w-12 h-12 rounded-lg flex items-center justify-center mb-3"
        style={{
          background: 'linear-gradient(135deg, hsl(220, 80%, 50%), hsl(260, 70%, 55%))',
        }}
      >
        <FolderOpen className="w-6 h-6 text-white" />
      </div>

      {/* Project name */}
      {isRenaming ? (
        <input
          ref={inputRef}
          type="text"
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          onBlur={handleSaveRename}
          onKeyDown={handleKeyDown}
          onClick={(e) => e.stopPropagation()}
          className="w-full bg-transparent border-b text-white font-medium outline-none px-0 py-1"
          style={{ borderColor: 'rgba(100, 140, 200, 0.5)' }}
        />
      ) : (
        <h3
          className="font-medium truncate"
          style={{ color: 'rgba(220, 230, 250, 0.95)' }}
        >
          {project.name}
        </h3>
      )}

      {/* Last modified */}
      <p
        className="text-xs mt-1"
        style={{ color: 'rgba(140, 160, 200, 0.6)' }}
      >
        {formatDate(project.updatedAt)}
      </p>
    </div>
  );
}

export function ProjectView() {
  const projectsMap = usePatternStore((state) => state.projects);
  const createProject = usePatternStore((state) => state.createProject);
  const openProject = usePatternStore((state) => state.openProject);
  const renameProject = usePatternStore((state) => state.renameProject);
  const deleteProject = usePatternStore((state) => state.deleteProject);
  const duplicateProject = usePatternStore((state) => state.duplicateProject);

  // Derive sorted project list from projects map
  const projects = useMemo(() => {
    return Object.values(projectsMap)
      .map(p => ({ id: p.id, name: p.name, createdAt: p.createdAt, updatedAt: p.updatedAt }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [projectsMap]);

  const handleCreateProject = () => {
    const name = `Project ${projects.length + 1}`;
    createProject(name);
  };

  return (
    <div
      className="min-h-screen"
      style={{
        background: 'radial-gradient(ellipse at top, rgba(40, 65, 110, 0.3) 0%, transparent 60%), linear-gradient(to bottom, #0f1520, #0a0d14)',
      }}
    >
      {/* Header */}
      <header
        className="sticky top-0 z-10 px-8 py-6"
        style={{
          background: 'linear-gradient(to bottom, rgba(15, 21, 32, 0.95), rgba(15, 21, 32, 0.8))',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid rgba(100, 140, 200, 0.1)',
        }}
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div>
            <h1
              className="text-2xl font-bold"
              style={{
                background: 'linear-gradient(135deg, hsl(220, 90%, 70%), hsl(260, 80%, 70%))',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Pattern Music
            </h1>
            <p className="text-sm mt-1" style={{ color: 'rgba(140, 160, 200, 0.6)' }}>
              {projects.length} {projects.length === 1 ? 'project' : 'projects'}
            </p>
          </div>

          <button
            onClick={handleCreateProject}
            className="flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all duration-200 hover:scale-105"
            style={{
              background: 'linear-gradient(135deg, hsl(220, 80%, 50%), hsl(260, 70%, 55%))',
              color: 'white',
              boxShadow: '0 4px 20px -4px hsla(240, 70%, 50%, 0.4)',
            }}
          >
            <Plus className="w-5 h-5" />
            New Project
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="px-8 py-8">
        <div className="max-w-6xl mx-auto">
          {projects.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24">
              <div
                className="w-20 h-20 rounded-2xl flex items-center justify-center mb-6"
                style={{
                  background: 'linear-gradient(135deg, rgba(100, 140, 200, 0.2), rgba(100, 140, 200, 0.1))',
                }}
              >
                <FolderOpen className="w-10 h-10" style={{ color: 'rgba(140, 180, 220, 0.6)' }} />
              </div>
              <h2
                className="text-xl font-medium mb-2"
                style={{ color: 'rgba(200, 215, 240, 0.9)' }}
              >
                No projects yet
              </h2>
              <p
                className="text-center mb-6"
                style={{ color: 'rgba(140, 160, 200, 0.6)' }}
              >
                Create your first project to start making music
              </p>
              <button
                onClick={handleCreateProject}
                className="flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all duration-200 hover:scale-105"
                style={{
                  background: 'linear-gradient(135deg, hsl(220, 80%, 50%), hsl(260, 70%, 55%))',
                  color: 'white',
                  boxShadow: '0 4px 20px -4px hsla(240, 70%, 50%, 0.4)',
                }}
              >
                <Plus className="w-5 h-5" />
                Create Project
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {/* New project card */}
              <button
                onClick={handleCreateProject}
                className="rounded-xl p-4 transition-all duration-200 hover:scale-[1.02] flex flex-col items-center justify-center min-h-[140px]"
                style={{
                  background: 'linear-gradient(135deg, rgba(100, 140, 200, 0.1), rgba(100, 140, 200, 0.05))',
                  border: '2px dashed rgba(100, 140, 200, 0.2)',
                }}
              >
                <div
                  className="w-12 h-12 rounded-lg flex items-center justify-center mb-3"
                  style={{
                    background: 'rgba(100, 140, 200, 0.15)',
                  }}
                >
                  <Plus className="w-6 h-6" style={{ color: 'rgba(140, 180, 220, 0.8)' }} />
                </div>
                <span
                  className="font-medium"
                  style={{ color: 'rgba(180, 200, 230, 0.8)' }}
                >
                  New Project
                </span>
              </button>

              {/* Existing projects */}
              {projects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  onOpen={() => openProject(project.id)}
                  onRename={(name) => renameProject(project.id, name)}
                  onDelete={() => deleteProject(project.id)}
                  onDuplicate={() => duplicateProject(project.id)}
                />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
