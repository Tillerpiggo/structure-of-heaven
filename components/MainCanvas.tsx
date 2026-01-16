'use client';

import { usePatternStore } from '@/lib/store';
import { isSequencePattern, SequencePattern } from '@/lib/types';
import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  SortableContext,
  horizontalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { useDroppable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { PatternBlock } from './PatternBlock';
import { SequenceItemDragData, useDndState } from './dnd';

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

// End zone for dropping items at the end of a sequence
interface EndZoneProps {
  sequenceId: string;
  index: number;
}

function EndZone({ sequenceId, index }: EndZoneProps) {
  const { activeId, activeData } = useDndState();
  const patterns = usePatternStore((state) => state.patterns);
  const { setNodeRef, isOver } = useDroppable({
    id: `endzone-${sequenceId}`,
    data: {
      type: 'end-zone',
      sequenceId,
      index,
    },
  });

  // Only show when dragging
  if (!activeId || !activeData) return null;

  // Get the pattern being dragged
  const activePattern = patterns[activeData.patternId];
  if (!activePattern) return null;

  return (
    <div
      ref={setNodeRef}
      className={`flex-shrink-0 transition-opacity ${isOver ? 'opacity-60' : 'opacity-30'}`}
    >
      <PatternBlock
        pattern={activePattern}
        patterns={patterns}
        showLabel={false}
        size="medium"
      />
    </div>
  );
}

// Sortable item within a container
interface SortableItemProps {
  id: string;
  sequenceId: string;
  index: number;
  isSelected: boolean;
  onSelect: () => void;
  onContextMenu: (e: React.MouseEvent) => void;
  currentBeat?: number;
  patternStartBeat: number;
}

function SortableItem({
  id,
  sequenceId,
  index,
  isSelected,
  onSelect,
  onContextMenu,
  currentBeat,
  patternStartBeat,
}: SortableItemProps) {
  const patterns = usePatternStore((state) => state.patterns);
  const pattern = patterns[id];

  // Use | as separator to avoid conflicts with hyphens in IDs
  const sortableId = `${sequenceId}|${index}`;

  const dragData: SequenceItemDragData = {
    type: 'sequence-item',
    patternId: id,
    sourceSequenceId: sequenceId,
    sourceIndex: index,
  };

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: sortableId,
    data: dragData,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    // Hide completely while dragging to prevent snap-back visual glitch
    opacity: isDragging ? 0 : 1,
    pointerEvents: isDragging ? 'none' as const : 'auto' as const,
  };

  if (!pattern) return null;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu(e);
      }}
      className={`cursor-grab active:cursor-grabbing flex-shrink-0 ${
        isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-zinc-900 rounded-md' : ''
      }`}
    >
      <PatternBlock
        pattern={pattern}
        patterns={patterns}
        currentBeat={currentBeat}
        patternStartBeat={patternStartBeat}
        showLabel={false}
        size="medium"
      />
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
  const transport = usePatternStore((state) => state.transport);
  const selection = usePatternStore((state) => state.selection);
  const updatePattern = usePatternStore((state) => state.updatePattern);
  const removeFromSequence = usePatternStore((state) => state.removeFromSequence);
  const deletePattern = usePatternStore((state) => state.deletePattern);
  const getDependents = usePatternStore((state) => state.getDependents);
  const selectPattern = usePatternStore((state) => state.selectPattern);

  const [isRenaming, setIsRenaming] = useState(false);
  const [selectedItemIndex, setSelectedItemIndex] = useState<number | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; index: number } | null>(null);

  const { activeId } = useDndState();

  // Set up as droppable
  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: `container-${sequence.id}`,
    data: {
      type: 'container',
      sequenceId: sequence.id,
      index: sequence.children.length, // Default drop at end
    },
  });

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

  // Calculate if this container's pattern is currently playing
  const isPlaying = transport.isPlaying && selection.selectedPatternId === sequence.id;
  const currentBeat = isPlaying ? transport.currentBeat % sequence.length : undefined;

  // Build sortable items list - use | separator for reliable parsing
  const sortableItems = sequence.children.map((_, index) => `${sequence.id}|${index}`);

  // Calculate beat offsets for each child
  const childBeatOffsets = useMemo(() => {
    const offsets: number[] = [];
    let accumulated = 0;
    for (const childId of sequence.children) {
      offsets.push(accumulated);
      const child = patterns[childId];
      accumulated += child?.length ?? 0;
    }
    return offsets;
  }, [sequence.children, patterns]);

  // Handle native drag for arrangement timeline
  const handleNativeDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('patternId', sequence.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const isSelected = selection.selectedPatternId === sequence.id;

  return (
    <div
      className={`bg-zinc-900 rounded-lg border transition-colors ${!isFirst ? 'mt-4' : ''} ${
        isSelected ? 'border-emerald-500 ring-1 ring-emerald-500/50' : 'border-zinc-700'
      }`}
      draggable
      onDragStart={handleNativeDragStart}
    >
      {/* Name bar - click to select for playback */}
      <div
        className={`flex items-center justify-between px-4 py-2 border-b rounded-t-lg cursor-pointer transition-colors ${
          isSelected ? 'border-emerald-500/50 bg-emerald-900/30' : 'border-zinc-700 bg-zinc-800/50 hover:bg-zinc-800'
        }`}
        onClick={() => selectPattern(sequence.id)}
      >
        <div className="flex items-center gap-2">
          <span className="text-white font-medium">{sequence.name}</span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsRenaming(true);
            }}
            className="text-zinc-500 hover:text-zinc-300 text-xs"
            title="Rename"
          >
            ✎
          </button>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-zinc-500">{sequence.length} beats</span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleDeleteContainer();
            }}
            className="text-zinc-500 hover:text-red-400 transition-colors text-sm"
            title="Delete container"
          >
            ×
          </button>
        </div>
      </div>

      {/* Sequence area */}
      <div
        ref={setDropRef}
        className={`p-4 min-h-[100px] overflow-x-auto transition-colors ${
          isOver ? 'bg-emerald-500/10' : ''
        }`}
        onClick={handleContainerClick}
      >
        {sequence.children.length === 0 ? (
          <div
            className={`h-20 border-2 border-dashed rounded-lg flex items-center justify-center transition-colors ${
              isOver ? 'border-emerald-500 bg-emerald-500/5' : 'border-zinc-700'
            }`}
          >
            <p className="text-zinc-500 text-sm">
              Drag patterns here from the right panel
            </p>
          </div>
        ) : (
          <SortableContext items={sortableItems} strategy={horizontalListSortingStrategy}>
            <div className="flex gap-2 items-start min-w-max">
              {sequence.children.map((childId, index) => (
                <SortableItem
                  key={`${childId}-${index}`}
                  id={childId}
                  sequenceId={sequence.id}
                  index={index}
                  isSelected={selectedItemIndex === index}
                  onSelect={() => setSelectedItemIndex(index)}
                  onContextMenu={(e) => handleItemContextMenu(e, index)}
                  currentBeat={currentBeat}
                  patternStartBeat={childBeatOffsets[index]}
                />
              ))}
              {/* End zone for dropping at end of list */}
              <EndZone sequenceId={sequence.id} index={sequence.children.length} />
            </div>
          </SortableContext>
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
