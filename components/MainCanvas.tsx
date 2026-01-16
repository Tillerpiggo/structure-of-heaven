'use client';

import { usePatternStore } from '@/lib/store';
import { Pattern, isAtomPattern, isSequencePattern, CompiledEvent } from '@/lib/types';
import { useState, useCallback, DragEvent, useMemo, useRef, useEffect } from 'react';

// Visual representation of a pattern's events
function PatternVisual({ pattern }: { pattern: Pattern }) {
  const compilePattern = usePatternStore((state) => state.compilePattern);

  const events = useMemo(() => {
    return compilePattern(pattern.id);
  }, [compilePattern, pattern.id]);

  const patternLength = pattern.length || 1;
  const gridCells = Math.max(Math.ceil(patternLength), 1);

  const cellEvents = useMemo(() => {
    const cells: { hasEvent: boolean; type: 'hit' | 'note' | 'rest'; events: CompiledEvent[] }[] = [];
    for (let i = 0; i < gridCells; i++) {
      cells.push({ hasEvent: false, type: 'rest', events: [] });
    }

    for (const event of events) {
      const cellIndex = Math.floor(event.time);
      if (cellIndex >= 0 && cellIndex < gridCells) {
        cells[cellIndex].hasEvent = true;
        cells[cellIndex].type = event.type as 'hit' | 'note';
        cells[cellIndex].events.push(event);
      }
    }

    return cells;
  }, [events, gridCells]);

  return (
    <div className="flex gap-0.5 mt-2">
      {cellEvents.map((cell, i) => (
        <div
          key={i}
          className={`h-3 flex-1 rounded-sm ${
            cell.hasEvent
              ? cell.type === 'hit'
                ? 'bg-orange-500'
                : cell.type === 'note'
                ? 'bg-blue-500'
                : 'bg-zinc-600'
              : 'bg-zinc-700/50'
          }`}
          title={cell.hasEvent ? `${cell.events.length} ${cell.type}(s) at beat ${i}` : `Beat ${i}`}
        />
      ))}
    </div>
  );
}

// Context menu component
interface ContextMenuProps {
  x: number;
  y: number;
  onRename: () => void;
  onDelete: () => void;
  onClose: () => void;
  canDelete: boolean;
}

function ContextMenu({ x, y, onRename, onDelete, onClose, canDelete }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      className="fixed bg-zinc-800 border border-zinc-700 rounded-lg shadow-xl py-1 z-50 min-w-[120px]"
      style={{ left: x, top: y }}
    >
      <button
        onClick={onRename}
        className="w-full px-3 py-1.5 text-left text-sm text-zinc-200 hover:bg-zinc-700 transition-colors"
      >
        Rename
      </button>
      <button
        onClick={onDelete}
        disabled={!canDelete}
        className="w-full px-3 py-1.5 text-left text-sm text-red-400 hover:bg-zinc-700 disabled:text-zinc-600 disabled:cursor-not-allowed transition-colors"
      >
        Delete
      </button>
    </div>
  );
}

// Rename dialog
interface RenameDialogProps {
  currentName: string;
  onSave: (name: string) => void;
  onClose: () => void;
}

function RenameDialog({ currentName, onSave, onClose }: RenameDialogProps) {
  const [name, setName] = useState(currentName);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      onSave(name.trim());
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        className="bg-zinc-800 rounded-lg p-4 w-72"
        onClick={(e) => e.stopPropagation()}
      >
        <label className="block text-sm text-zinc-400 mb-2">Pattern name</label>
        <input
          ref={inputRef}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-3 py-2 bg-zinc-700 border border-zinc-600 rounded text-white focus:outline-none focus:border-emerald-500"
        />
        <div className="flex gap-2 mt-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 bg-zinc-700 hover:bg-zinc-600 text-zinc-300 rounded text-sm transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-sm transition-colors"
          >
            Save
          </button>
        </div>
      </form>
    </div>
  );
}

// Quick create button component (for Level 1 atoms)
type QuickCreateType = 'hit' | 'note' | 'rest';

function QuickCreateButton({ type, onClick }: { type: QuickCreateType; onClick: () => void }) {
  const colors = {
    hit: 'border-orange-500/50 hover:border-orange-500 hover:bg-orange-500/10 text-orange-400',
    note: 'border-blue-500/50 hover:border-blue-500 hover:bg-blue-500/10 text-blue-400',
    rest: 'border-zinc-500/50 hover:border-zinc-500 hover:bg-zinc-500/10 text-zinc-400',
  };

  const icons = {
    hit: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
        <rect x="6" y="6" width="12" height="12" rx="2" />
      </svg>
    ),
    note: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
      </svg>
    ),
    rest: (
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 4c-4.41 0-8 3.59-8 8s3.59 8 8 8 8-3.59 8-8-3.59-8-8-8zm0 14c-3.31 0-6-2.69-6-6s2.69-6 6-6 6 2.69 6 6-2.69 6-6 6z" />
      </svg>
    ),
  };

  return (
    <button
      onClick={onClick}
      className={`p-3 rounded border-2 border-dashed ${colors[type]} transition-all flex flex-col items-center justify-center gap-1`}
    >
      {icons[type]}
      <span className="text-xs capitalize">+ {type}</span>
    </button>
  );
}

// Pattern card component with context menu
interface PatternCardProps {
  pattern: Pattern;
  isSelected: boolean;
  onClick: () => void;
  onContextMenu: (e: React.MouseEvent) => void;
  draggable?: boolean;
  onDragStart?: (e: DragEvent) => void;
}

function PatternCard({ pattern, isSelected, onClick, onContextMenu, draggable, onDragStart }: PatternCardProps) {
  const getTypeColor = () => {
    if (isAtomPattern(pattern)) {
      switch (pattern.atomType) {
        case 'hit':
          return 'bg-orange-500/20 border-orange-500';
        case 'note':
          return 'bg-blue-500/20 border-blue-500';
        case 'rest':
          return 'bg-zinc-500/20 border-zinc-500';
        case 'operator':
          return 'bg-purple-500/20 border-purple-500';
      }
    }
    if (isSequencePattern(pattern)) {
      return 'bg-emerald-500/20 border-emerald-500';
    }
    return 'bg-violet-500/20 border-violet-500';
  };

  const getTypeLabel = () => {
    if (isAtomPattern(pattern)) {
      return pattern.atomType;
    }
    if (isSequencePattern(pattern)) {
      return 'sequence';
    }
    return 'compound';
  };

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onClick={onClick}
      onContextMenu={onContextMenu}
      className={`p-3 rounded border-2 cursor-pointer transition-all ${getTypeColor()} ${
        isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-zinc-900' : ''
      }`}
    >
      <div className="flex items-center justify-between mb-1">
        <span className="text-white font-medium truncate">{pattern.name}</span>
        <span className="text-xs px-1.5 py-0.5 rounded bg-black/30 text-zinc-300 capitalize">
          {getTypeLabel()}
        </span>
      </div>
      <PatternVisual pattern={pattern} />
      <div className="text-xs text-zinc-400 mt-1">
        {pattern.length} beat{pattern.length !== 1 ? 's' : ''}
      </div>
    </div>
  );
}

// Sequence editor - arrangement view for editing a sequence pattern
interface SequenceEditorProps {
  pattern: Pattern;
}

function SequenceEditor({ pattern }: SequenceEditorProps) {
  const patterns = usePatternStore((state) => state.patterns);
  const removeFromSequence = usePatternStore((state) => state.removeFromSequence);
  const reorderSequence = usePatternStore((state) => state.reorderSequence);
  const addToSequence = usePatternStore((state) => state.addToSequence);

  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  if (!isSequencePattern(pattern)) {
    return null;
  }

  const handleDragOver = (e: DragEvent, index: number) => {
    e.preventDefault();
    setDragOverIndex(index);
  };

  const handleDrop = (e: DragEvent, index: number) => {
    e.preventDefault();
    setDragOverIndex(null);

    const patternId = e.dataTransfer.getData('patternId');
    const fromIndex = e.dataTransfer.getData('fromIndex');

    if (fromIndex !== '') {
      // Reordering within sequence
      reorderSequence(pattern.id, parseInt(fromIndex), index);
    } else if (patternId) {
      // Adding from palette
      addToSequence(pattern.id, patternId, index);
    }
  };

  const handleChildDragStart = (e: DragEvent, index: number) => {
    e.dataTransfer.setData('fromIndex', index.toString());
    e.dataTransfer.effectAllowed = 'move';
  };

  const getChildColor = (child: Pattern) => {
    if (isAtomPattern(child)) {
      switch (child.atomType) {
        case 'hit':
          return 'bg-orange-500 border-orange-400';
        case 'note':
          return 'bg-blue-500 border-blue-400';
        case 'rest':
          return 'bg-zinc-600 border-zinc-500';
      }
    }
    return 'bg-emerald-500 border-emerald-400';
  };

  return (
    <div className="mt-4 p-4 bg-zinc-900 rounded-lg border border-zinc-700">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-zinc-300">Sequence Timeline</h3>
        <span className="text-xs text-zinc-500">{pattern.length} beats total</span>
      </div>

      {pattern.children.length === 0 ? (
        <div
          className="h-16 border-2 border-dashed border-zinc-700 rounded-lg flex items-center justify-center"
          onDragOver={(e) => handleDragOver(e, 0)}
          onDragLeave={() => setDragOverIndex(null)}
          onDrop={(e) => handleDrop(e, 0)}
        >
          <p className="text-zinc-500 text-sm">
            Drag patterns here from the palette
          </p>
        </div>
      ) : (
        <div className="flex gap-1 items-stretch min-h-[4rem]">
          {/* Drop zone at start */}
          <div
            className={`w-1 rounded transition-all ${
              dragOverIndex === 0 ? 'bg-emerald-500 w-2' : 'bg-transparent'
            }`}
            onDragOver={(e) => handleDragOver(e, 0)}
            onDragLeave={() => setDragOverIndex(null)}
            onDrop={(e) => handleDrop(e, 0)}
          />

          {pattern.children.map((childId, index) => {
            const child = patterns[childId];
            if (!child) return null;

            return (
              <div key={`${childId}-${index}`} className="flex items-stretch">
                <div
                  draggable
                  onDragStart={(e) => handleChildDragStart(e, index)}
                  className={`flex flex-col justify-center px-3 py-2 rounded border-2 cursor-move transition-all ${getChildColor(
                    child
                  )} min-w-[60px]`}
                  style={{ flex: child.length }}
                >
                  <span className="text-white text-xs font-medium truncate">{child.name}</span>
                  <span className="text-white/60 text-[10px]">{child.length}b</span>
                  <button
                    onClick={() => removeFromSequence(pattern.id, index)}
                    className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-white text-xs hidden group-hover:flex items-center justify-center"
                  >
                    x
                  </button>
                </div>

                {/* Drop zone after each item */}
                <div
                  className={`w-1 rounded transition-all ${
                    dragOverIndex === index + 1 ? 'bg-emerald-500 w-2' : 'bg-transparent'
                  }`}
                  onDragOver={(e) => handleDragOver(e, index + 1)}
                  onDragLeave={() => setDragOverIndex(null)}
                  onDrop={(e) => handleDrop(e, index + 1)}
                />
              </div>
            );
          })}
        </div>
      )}

      <p className="text-xs text-zinc-600 mt-3">
        Drag to reorder. Drag from palette to add.
      </p>
    </div>
  );
}

export function MainCanvas() {
  const levels = usePatternStore((state) => state.levels);
  const selection = usePatternStore((state) => state.selection);
  const patterns = usePatternStore((state) => state.patterns);
  const getPatternsForLevel = usePatternStore((state) => state.getPatternsForLevel);
  const selectPattern = usePatternStore((state) => state.selectPattern);
  const createAtomPattern = usePatternStore((state) => state.createAtomPattern);
  const createSequencePattern = usePatternStore((state) => state.createSequencePattern);
  const updatePattern = usePatternStore((state) => state.updatePattern);
  const deletePattern = usePatternStore((state) => state.deletePattern);
  const getDependents = usePatternStore((state) => state.getDependents);
  const setFocusedArea = usePatternStore((state) => state.setFocusedArea);

  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; patternId: string } | null>(null);
  const [renameDialog, setRenameDialog] = useState<{ patternId: string; name: string } | null>(null);

  const selectedLevel = levels.find((l) => l.id === selection.selectedLevelId);
  const levelPatterns = selectedLevel ? getPatternsForLevel(selectedLevel.number) : [];
  const selectedPattern = selection.selectedPatternId ? patterns[selection.selectedPatternId] : null;

  // Level 1 = atoms, Level 2+ = sequences
  const isAtomLevel = selectedLevel?.number === 1;

  // Generate default name for new patterns
  const getDefaultName = useCallback(
    (type: QuickCreateType | 'sequence') => {
      if (type === 'sequence') {
        const existingCount = levelPatterns.filter((p) => isSequencePattern(p)).length;
        return `Pattern ${existingCount + 1}`;
      }
      const existingCount = levelPatterns.filter(
        (p) => isAtomPattern(p) && p.atomType === type
      ).length;
      const typeNames: Record<QuickCreateType, string> = { hit: 'Hit', note: 'Note', rest: 'Rest' };
      return `${typeNames[type]} ${existingCount + 1}`;
    },
    [levelPatterns]
  );

  // Quick create atom pattern (Level 1)
  const handleQuickCreateAtom = useCallback(
    (type: QuickCreateType) => {
      if (!selectedLevel) return;

      const name = getDefaultName(type);
      const patternId = createAtomPattern(selectedLevel.number, type, name, {
        pitch: type === 'note' ? 60 : undefined,
        velocity: type !== 'rest' ? 1 : undefined,
        duration: 1,
      });
      selectPattern(patternId);
    },
    [selectedLevel, getDefaultName, createAtomPattern, selectPattern]
  );

  // Quick create sequence pattern (Level 2+)
  const handleQuickCreateSequence = useCallback(() => {
    if (!selectedLevel) return;

    const name = getDefaultName('sequence');
    const patternId = createSequencePattern(selectedLevel.number, name);
    selectPattern(patternId);
  }, [selectedLevel, getDefaultName, createSequencePattern, selectPattern]);

  // Context menu handlers
  const handleContextMenu = useCallback((e: React.MouseEvent, patternId: string) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, patternId });
  }, []);

  const handleRename = useCallback(() => {
    if (!contextMenu) return;
    const pattern = patterns[contextMenu.patternId];
    if (pattern) {
      setRenameDialog({ patternId: contextMenu.patternId, name: pattern.name });
    }
    setContextMenu(null);
  }, [contextMenu, patterns]);

  const handleSaveRename = useCallback(
    (name: string) => {
      if (renameDialog) {
        updatePattern(renameDialog.patternId, { name });
      }
      setRenameDialog(null);
    },
    [renameDialog, updatePattern]
  );

  const handleDelete = useCallback(() => {
    if (!contextMenu) return;
    const dependents = getDependents(contextMenu.patternId);
    if (dependents.length > 0) {
      alert(`Cannot delete: ${dependents.length} pattern(s) depend on this`);
    } else {
      deletePattern(contextMenu.patternId);
    }
    setContextMenu(null);
  }, [contextMenu, getDependents, deletePattern]);

  const canDelete = contextMenu
    ? getDependents(contextMenu.patternId).length === 0 && patterns[contextMenu.patternId]?.level > 0
    : false;

  return (
    <div
      className="flex-1 bg-zinc-950 p-4 overflow-auto"
      onClick={() => {
        setFocusedArea('canvas');
        setContextMenu(null);
      }}
    >
      {!selectedLevel ? (
        <div className="h-full flex items-center justify-center text-zinc-500">
          <div className="text-center">
            <p className="text-lg mb-2">No level selected</p>
            <p className="text-sm">Select a level from the sidebar</p>
          </div>
        </div>
      ) : (
        <>
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">
              {selectedLevel.name}
              {!selectedLevel.isEditable && ' (Read-only)'}
            </h2>
            <span className="text-xs text-zinc-500">
              {isAtomLevel ? 'Atoms' : 'Sequences'}
            </span>
          </div>

          {/* Patterns grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {levelPatterns.map((pattern) => (
              <PatternCard
                key={pattern.id}
                pattern={pattern}
                isSelected={selection.selectedPatternId === pattern.id}
                onClick={() => selectPattern(pattern.id)}
                onContextMenu={(e) => handleContextMenu(e, pattern.id)}
                draggable={false}
              />
            ))}

            {/* Quick create buttons */}
            {selectedLevel.isEditable && (
              isAtomLevel ? (
                <>
                  <QuickCreateButton type="hit" onClick={() => handleQuickCreateAtom('hit')} />
                  <QuickCreateButton type="note" onClick={() => handleQuickCreateAtom('note')} />
                  <QuickCreateButton type="rest" onClick={() => handleQuickCreateAtom('rest')} />
                </>
              ) : (
                <button
                  onClick={handleQuickCreateSequence}
                  className="p-3 rounded border-2 border-dashed border-emerald-500/50 hover:border-emerald-500 hover:bg-emerald-500/10 text-emerald-400 transition-all flex flex-col items-center justify-center gap-1"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
                  </svg>
                  <span className="text-xs">+ Sequence</span>
                </button>
              )
            )}
          </div>

          {/* Sequence editor for selected sequence pattern */}
          {selectedPattern && isSequencePattern(selectedPattern) && (
            <SequenceEditor pattern={selectedPattern} />
          )}

          {/* Empty state message */}
          {levelPatterns.length === 0 && selectedLevel.isEditable && (
            <p className="mt-4 text-sm text-zinc-500 text-center">
              {isAtomLevel
                ? 'Create atoms (hit, note, rest) to build your musical vocabulary'
                : 'Create sequences to compose patterns from lower levels'}
            </p>
          )}
        </>
      )}

      {/* Context Menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onRename={handleRename}
          onDelete={handleDelete}
          onClose={() => setContextMenu(null)}
          canDelete={canDelete}
        />
      )}

      {/* Rename Dialog */}
      {renameDialog && (
        <RenameDialog
          currentName={renameDialog.name}
          onSave={handleSaveRename}
          onClose={() => setRenameDialog(null)}
        />
      )}
    </div>
  );
}
