'use client';

import { usePatternStore } from '@/lib/store';
import { isSequencePattern, SequencePattern } from '@/lib/types';
import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { HorizontalDragList } from './dnd';
import { PatternBlock } from './PatternBlock';
import { Play } from 'lucide-react';
import { audioEngine } from '@/lib/audioEngine';

interface ChildRef {
  id: string;
  childId: string;
}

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

// Context menu for items
interface ContextMenuProps {
  x: number;
  y: number;
  onDelete: () => void;
  onClose: () => void;
}

function ContextMenu({ x, y, onDelete, onClose }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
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

// Container component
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
  const setSequenceChildren = usePatternStore((state) => state.setSequenceChildren);
  const addToSequence = usePatternStore((state) => state.addToSequence);
  const deletePattern = usePatternStore((state) => state.deletePattern);
  const getDependents = usePatternStore((state) => state.getDependents);
  const selectPattern = usePatternStore((state) => state.selectPattern);
  const compilePattern = usePatternStore((state) => state.compilePattern);
  const setPlaying = usePatternStore((state) => state.setPlaying);
  const setCurrentBeat = usePatternStore((state) => state.setCurrentBeat);

  const [isRenaming, setIsRenaming] = useState(false);
  const [selectedItemIndex, setSelectedItemIndex] = useState<number | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; index: number } | null>(null);
  const [audioInitialized, setAudioInitialized] = useState(false);

  // Play this container's pattern
  const handlePlay = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (!audioInitialized) {
      await audioEngine.initialize();
      audioEngine.setBpm(transport.bpm);
      audioEngine.setCurrentBeatCallback(setCurrentBeat);
      setAudioInitialized(true);
    }

    const events = compilePattern(sequence.id);
    audioEngine.scheduleEvents(events, sequence.length, true);
    audioEngine.play();
    setPlaying(true);
  }, [audioInitialized, transport.bpm, sequence.id, sequence.length, compilePattern, setPlaying, setCurrentBeat]);

  // Handle keyboard delete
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

  const handleContextMenu = (e: React.MouseEvent, index: number) => {
    e.preventDefault();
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

  // Playback state
  const isPlaying = transport.isPlaying && selection.selectedPatternId === sequence.id;
  const currentBeat = isPlaying ? transport.currentBeat % sequence.length : undefined;

  // Beat offsets for playhead
  const childBeatOffsets = useMemo(() => {
    const offsets: number[] = [];
    let acc = 0;
    for (const childId of sequence.children) {
      offsets.push(acc);
      acc += patterns[childId]?.length ?? 0;
    }
    return offsets;
  }, [sequence.children, patterns]);

  // Child refs for HorizontalDragList
  // We need stable IDs that persist across reorders for smooth animations
  const slotIdsRef = useRef<string[]>([]);
  const slotIdCounterRef = useRef(0);

  const childRefs: ChildRef[] = useMemo(() => {
    const currentChildren = sequence.children;
    const prevIds = slotIdsRef.current;

    // Only generate new IDs when items are added (length increased)
    // When reordering, handleReorder updates slotIdsRef directly
    if (currentChildren.length > prevIds.length) {
      // Add new IDs for new slots
      const newIds = [...prevIds];
      for (let i = prevIds.length; i < currentChildren.length; i++) {
        newIds.push(`slot-${slotIdCounterRef.current++}`);
      }
      slotIdsRef.current = newIds;
    } else if (currentChildren.length < prevIds.length) {
      // Trim IDs when items are removed
      slotIdsRef.current = prevIds.slice(0, currentChildren.length);
    }

    return currentChildren.map((childId, idx) => ({
      id: slotIdsRef.current[idx],
      childId,
    }));
  }, [sequence.children]);

  // Native drag for arrangement timeline
  const handleNativeDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('patternId', sequence.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  // Handle reordering - update slot IDs to maintain stable identity across renders
  const handleReorder = useCallback((reorderedItems: ChildRef[]) => {
    // Preserve the ID order so animations work correctly
    slotIdsRef.current = reorderedItems.map(item => item.id);
    setSequenceChildren(sequence.id, reorderedItems.map(item => item.childId));
  }, [sequence.id, setSequenceChildren]);

  // Handle native drops from palette
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const patternId = e.dataTransfer.getData('patternId');
    if (patternId && patterns[patternId]) {
      addToSequence(sequence.id, patternId);
    }
  }, [sequence.id, patterns, addToSequence]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }, []);

  const isSelected = selection.selectedPatternId === sequence.id;

  return (
    <div
      className={`bg-zinc-900 rounded-lg border transition-colors ${!isFirst ? 'mt-4' : ''} ${
        isSelected ? 'border-emerald-500 ring-1 ring-emerald-500/50' : 'border-zinc-700'
      }`}
      draggable
      onDragStart={handleNativeDragStart}
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between px-4 py-2 border-b rounded-t-lg cursor-pointer transition-colors ${
          isSelected ? 'border-emerald-500/50 bg-emerald-900/30' : 'border-zinc-700 bg-zinc-800/50 hover:bg-zinc-800'
        }`}
        onClick={() => selectPattern(sequence.id)}
      >
        <div className="flex items-center gap-2">
          <span className="text-white font-medium">{sequence.name}</span>
          <button
            onClick={(e) => { e.stopPropagation(); setIsRenaming(true); }}
            className="text-zinc-500 hover:text-zinc-300 text-xs"
            title="Rename"
          >
            ✎
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handlePlay}
            className="p-1 text-zinc-400 hover:text-emerald-400 transition-colors"
            title="Play pattern"
          >
            <Play className="w-4 h-4" fill="currentColor" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); handleDeleteContainer(); }}
            className="text-zinc-500 hover:text-red-400 transition-colors text-sm"
            title="Delete container"
          >
            ×
          </button>
        </div>
      </div>

      {/* Droppable sequence area */}
      <div
        onClick={() => setSelectedItemIndex(null)}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
      >
        <HorizontalDragList
          items={childRefs}
          onReorder={handleReorder}
          className="flex items-center min-w-max p-4 min-h-[100px] overflow-x-auto"
          itemClassName="flex-shrink-0"
          emptyState={
            <div className="h-20 border-2 border-dashed border-zinc-700 rounded-lg flex items-center justify-center w-full">
              <p className="text-zinc-500 text-sm">Drag patterns here</p>
            </div>
          }
          renderItem={(item, index, isDragging) => {
            const pattern = patterns[item.childId];
            if (!pattern) return null;

            return (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedItemIndex(index);
                }}
                onContextMenu={(e) => handleContextMenu(e, index)}
                className={`cursor-grab active:cursor-grabbing ${
                  selectedItemIndex === index
                    ? 'ring-2 ring-white ring-offset-2 ring-offset-zinc-900 rounded-md'
                    : ''
                } ${isDragging ? 'opacity-90 shadow-lg' : ''}`}
              >
                <PatternBlock
                  pattern={pattern}
                  patterns={patterns}
                  currentBeat={currentBeat}
                  patternStartBeat={childBeatOffsets[index]}
                  showLabel={false}
                  size="medium"
                />
              </div>
            );
          }}
        />
      </div>

      {/* Dialogs */}
      {isRenaming && (
        <RenameDialog
          currentName={sequence.name}
          onSave={handleRename}
          onClose={() => setIsRenaming(false)}
        />
      )}
      {contextMenu && (
        <ContextMenu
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
            <h2 className="text-lg font-semibold text-white">{selectedLevel.name}</h2>
            <span className="text-xs text-zinc-500">
              {containers.length} container{containers.length !== 1 ? 's' : ''}
            </span>
          </div>

          {/* Containers */}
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
