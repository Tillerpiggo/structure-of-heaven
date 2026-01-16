'use client';

import { usePatternStore } from '@/lib/store';
import { Pattern, isAtomPattern, isSequencePattern, SequencePattern } from '@/lib/types';
import { useState, useCallback, DragEvent, useMemo, useRef, useEffect, KeyboardEvent } from 'react';

// Pixels per beat for rendering
const PIXELS_PER_BEAT = 60;

// Rename dialog component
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

// Context menu for items within a container
interface ItemContextMenuProps {
  x: number;
  y: number;
  onDelete: () => void;
  onClose: () => void;
}

function ItemContextMenu({ x, y, onDelete, onClose }: ItemContextMenuProps) {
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
      className="fixed bg-zinc-800 border border-zinc-700 rounded-lg shadow-xl py-1 z-50 min-w-[100px]"
      style={{ left: x, top: y }}
    >
      <button
        onClick={onDelete}
        className="w-full px-3 py-1.5 text-left text-sm text-red-400 hover:bg-zinc-700 transition-colors"
      >
        Delete
      </button>
    </div>
  );
}

// Single pattern item within a container's sequence
interface SequenceItemProps {
  pattern: Pattern;
  index: number;
  isSelected: boolean;
  onSelect: () => void;
  onDragStart: (e: DragEvent, index: number) => void;
  onContextMenu: (e: React.MouseEvent) => void;
}

function SequenceItem({ pattern, index, isSelected, onSelect, onDragStart, onContextMenu }: SequenceItemProps) {
  const getColor = () => {
    if (isAtomPattern(pattern)) {
      return pattern.atomType === 'beat'
        ? 'bg-orange-500 border-orange-400'
        : 'bg-zinc-600 border-zinc-500';
    }
    return 'bg-emerald-500 border-emerald-400';
  };

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, index)}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu(e);
      }}
      className={`flex flex-col justify-center px-3 py-2 rounded border-2 cursor-grab active:cursor-grabbing transition-all ${getColor()} ${
        isSelected ? 'ring-2 ring-white ring-offset-1 ring-offset-zinc-900' : ''
      }`}
      style={{
        width: Math.max(pattern.length * PIXELS_PER_BEAT, 50),
        minWidth: 50,
      }}
    >
      <span className="text-white text-xs font-medium truncate">{pattern.name}</span>
      <span className="text-white/60 text-[10px]">{pattern.length}b</span>
    </div>
  );
}

// Container component - represents a single pattern (sequence) at the current level
interface ContainerProps {
  sequence: SequencePattern;
  isFirst: boolean;
}

function Container({ sequence, isFirst }: ContainerProps) {
  const patterns = usePatternStore((state) => state.patterns);
  const updatePattern = usePatternStore((state) => state.updatePattern);
  const addToSequence = usePatternStore((state) => state.addToSequence);
  const removeFromSequence = usePatternStore((state) => state.removeFromSequence);
  const reorderSequence = usePatternStore((state) => state.reorderSequence);
  const deletePattern = usePatternStore((state) => state.deletePattern);
  const getDependents = usePatternStore((state) => state.getDependents);

  const [isRenaming, setIsRenaming] = useState(false);
  const [selectedItemIndex, setSelectedItemIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; index: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Handle keyboard events for delete
  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (selectedItemIndex !== null && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault();
        removeFromSequence(sequence.id, selectedItemIndex);
        setSelectedItemIndex(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedItemIndex, sequence.id, removeFromSequence]);

  // Calculate which index to insert at based on mouse position
  const calculateDropIndex = (e: DragEvent): number => {
    if (!containerRef.current || sequence.children.length === 0) return 0;

    const containerRect = containerRef.current.getBoundingClientRect();
    const mouseX = e.clientX - containerRect.left + containerRef.current.scrollLeft - 16; // 16 = padding

    // Find position among children
    let accumulatedWidth = 0;
    for (let i = 0; i < sequence.children.length; i++) {
      const child = patterns[sequence.children[i]];
      if (!child) continue;

      const childWidth = Math.max(child.length * PIXELS_PER_BEAT, 50) + 8; // +8 for gap-2
      const midpoint = accumulatedWidth + childWidth / 2;

      if (mouseX < midpoint) {
        return i;
      }
      accumulatedWidth += childWidth;
    }

    return sequence.children.length; // Drop at end
  };

  const handleSequenceAreaDragOver = (e: DragEvent) => {
    e.preventDefault();
    const index = calculateDropIndex(e);
    setDragOverIndex(index);
  };

  const handleDragLeave = () => {
    setDragOverIndex(null);
  };

  const handleSequenceAreaDrop = (e: DragEvent) => {
    e.preventDefault();
    const index = dragOverIndex ?? calculateDropIndex(e);
    setDragOverIndex(null);

    const patternId = e.dataTransfer.getData('patternId');
    const fromIndex = e.dataTransfer.getData('fromIndex');
    const fromSequenceId = e.dataTransfer.getData('fromSequenceId');

    if (fromIndex !== '' && fromSequenceId === sequence.id) {
      // Reordering within same sequence
      const from = parseInt(fromIndex);
      // Adjust target index if moving forward
      const to = from < index ? index - 1 : index;
      if (from !== to) {
        reorderSequence(sequence.id, from, to);
      }
    } else if (patternId) {
      // Adding from palette
      addToSequence(sequence.id, patternId, index);
    }
  };

  // Calculate position for the drop indicator line
  const getDropIndicatorPosition = (): number => {
    if (dragOverIndex === null || dragOverIndex === 0) return 0;

    let position = 0;
    for (let i = 0; i < dragOverIndex && i < sequence.children.length; i++) {
      const child = patterns[sequence.children[i]];
      if (child) {
        position += Math.max(child.length * PIXELS_PER_BEAT, 50) + 8; // +8 for gap-2
      }
    }
    return position - 2; // -2 to center the indicator
  };

  const handleItemDragStart = (e: DragEvent, index: number) => {
    e.dataTransfer.setData('fromIndex', index.toString());
    e.dataTransfer.setData('fromSequenceId', sequence.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleRename = (name: string) => {
    updatePattern(sequence.id, { name });
    setIsRenaming(false);
  };

  const handleDeleteContainer = () => {
    const dependents = getDependents(sequence.id);
    if (dependents.length > 0) {
      alert(`Cannot delete: ${dependents.length} pattern(s) depend on this`);
    } else {
      deletePattern(sequence.id);
    }
  };

  const handleItemContextMenu = (e: React.MouseEvent, index: number) => {
    setContextMenu({ x: e.clientX, y: e.clientY, index });
    setSelectedItemIndex(index);
  };

  const handleDeleteItem = () => {
    if (contextMenu) {
      removeFromSequence(sequence.id, contextMenu.index);
      setContextMenu(null);
      setSelectedItemIndex(null);
    }
  };

  // Click outside to deselect
  const handleContainerClick = () => {
    setSelectedItemIndex(null);
  };

  return (
    <div className={`bg-zinc-900 rounded-lg border border-zinc-700 ${!isFirst ? 'mt-4' : ''}`}>
      {/* Name bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-zinc-700 bg-zinc-800/50 rounded-t-lg">
        <button
          onClick={() => setIsRenaming(true)}
          className="text-white font-medium hover:text-emerald-400 transition-colors text-left"
        >
          {sequence.name}
        </button>
        <div className="flex items-center gap-3">
          <span className="text-xs text-zinc-500">{sequence.length} beats</span>
          <button
            onClick={handleDeleteContainer}
            className="text-zinc-500 hover:text-red-400 transition-colors text-sm"
            title="Delete container"
          >
            ×
          </button>
        </div>
      </div>

      {/* Sequence area */}
      <div
        ref={containerRef}
        className="p-4 min-h-[80px] overflow-x-auto"
        onClick={handleContainerClick}
        onDragOver={handleSequenceAreaDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleSequenceAreaDrop}
      >
        {sequence.children.length === 0 ? (
          <div
            className={`h-16 border-2 border-dashed rounded-lg flex items-center justify-center transition-colors ${
              dragOverIndex === 0 ? 'border-emerald-500 bg-emerald-500/10' : 'border-zinc-700'
            }`}
          >
            <p className="text-zinc-500 text-sm">
              Drag patterns here from the right panel
            </p>
          </div>
        ) : (
          <div className="flex gap-2 items-stretch relative">
            {/* Drop indicator */}
            {dragOverIndex !== null && (
              <div
                className="absolute top-0 bottom-0 w-1 bg-emerald-500 rounded z-10 transition-all"
                style={{ left: getDropIndicatorPosition() }}
              />
            )}

            {sequence.children.map((childId, index) => {
              const child = patterns[childId];
              if (!child) return null;

              return (
                <SequenceItem
                  key={`${childId}-${index}`}
                  pattern={child}
                  index={index}
                  isSelected={selectedItemIndex === index}
                  onSelect={() => setSelectedItemIndex(index)}
                  onDragStart={handleItemDragStart}
                  onContextMenu={(e) => handleItemContextMenu(e, index)}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Rename dialog */}
      {isRenaming && (
        <RenameDialog
          currentName={sequence.name}
          onSave={handleRename}
          onClose={() => setIsRenaming(false)}
        />
      )}

      {/* Item context menu */}
      {contextMenu && (
        <ItemContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onDelete={handleDeleteItem}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
}

export function MainCanvas() {
  const levels = usePatternStore((state) => state.levels);
  const selection = usePatternStore((state) => state.selection);
  const patterns = usePatternStore((state) => state.patterns);
  const getPatternsForLevel = usePatternStore((state) => state.getPatternsForLevel);
  const createSequencePattern = usePatternStore((state) => state.createSequencePattern);
  const setFocusedArea = usePatternStore((state) => state.setFocusedArea);

  const selectedLevel = levels.find((l) => l.id === selection.selectedLevelId);

  // Get all sequence patterns (containers) at the current level
  const containers = useMemo(() => {
    if (!selectedLevel) return [];
    return getPatternsForLevel(selectedLevel.number).filter(
      (p): p is SequencePattern => isSequencePattern(p)
    );
  }, [selectedLevel, getPatternsForLevel, patterns]);

  const handleAddContainer = useCallback(() => {
    if (!selectedLevel) return;
    const count = containers.length;
    createSequencePattern(selectedLevel.number, `Pattern ${count + 1}`);
  }, [selectedLevel, containers.length, createSequencePattern]);

  return (
    <div
      className="flex-1 bg-zinc-950 p-4 overflow-auto"
      onClick={() => setFocusedArea('canvas')}
    >
      {!selectedLevel ? (
        <div className="h-full flex items-center justify-center text-zinc-500">
          <div className="text-center">
            <p className="text-lg mb-2">No level selected</p>
            <p className="text-sm">Select a level from the sidebar or add a new one</p>
          </div>
        </div>
      ) : selectedLevel.number === 0 ? (
        <div className="h-full flex items-center justify-center text-zinc-500">
          <div className="text-center">
            <p className="text-lg mb-2">Primitives</p>
            <p className="text-sm">These are the basic building blocks (Beat and Rest).</p>
            <p className="text-sm mt-2">Go to Level 1 or higher to create patterns.</p>
          </div>
        </div>
      ) : (
        <>
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">
              {selectedLevel.name}
            </h2>
            <span className="text-xs text-zinc-500">
              {containers.length} container{containers.length !== 1 ? 's' : ''}
            </span>
          </div>

          {/* Containers list */}
          <div className="space-y-0">
            {containers.map((container, index) => (
              <Container key={container.id} sequence={container} isFirst={index === 0} />
            ))}
          </div>

          {/* Add container button */}
          <button
            onClick={handleAddContainer}
            className="mt-4 w-full py-3 border-2 border-dashed border-zinc-700 hover:border-emerald-500 rounded-lg text-zinc-500 hover:text-emerald-400 transition-colors flex items-center justify-center gap-2"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
            </svg>
            Add Container
          </button>

          {/* Empty state */}
          {containers.length === 0 && (
            <p className="mt-4 text-sm text-zinc-500 text-center">
              No containers yet. Click &quot;Add Container&quot; to create your first pattern.
            </p>
          )}
        </>
      )}
    </div>
  );
}
