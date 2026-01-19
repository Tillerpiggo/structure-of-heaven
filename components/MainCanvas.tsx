'use client';

import { usePatternStore } from '@/lib/store';
import { isSequencePattern, SequencePattern } from '@/lib/types';
import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { HorizontalDragList } from './dnd';
import { PatternBlock } from './PatternBlock';
import { Play, Pause } from 'lucide-react';
import { audioEngine } from '@/lib/audioEngine';
import { getLevelColors } from '@/lib/levelColors';

interface ChildRef {
  id: string;
  childId: string;
}

// Inline editable name component
interface InlineEditableNameProps {
  name: string;
  onSave: (name: string) => void;
  isEditing: boolean;
  onStartEditing: () => void;
  onStopEditing: () => void;
}

function InlineEditableName({ name, onSave, isEditing, onStartEditing, onStopEditing }: InlineEditableNameProps) {
  const [editValue, setEditValue] = useState(name);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing) {
      setEditValue(name);
      // Use setTimeout to ensure the input is mounted before focusing
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 0);
    }
  }, [isEditing, name]);

  const handleSave = () => {
    const trimmed = editValue.trim();
    if (trimmed && trimmed !== name) {
      onSave(trimmed);
    }
    onStopEditing();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSave();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setEditValue(name);
      onStopEditing();
    }
  };

  if (isEditing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={editValue}
        onChange={(e) => setEditValue(e.target.value)}
        onBlur={handleSave}
        onKeyDown={handleKeyDown}
        onClick={(e) => e.stopPropagation()}
        className="text-white font-medium bg-transparent border-b border-white/40 outline-none px-0 py-0"
        style={{ width: `${Math.max(editValue.length, 1)}ch` }}
      />
    );
  }

  return (
    <span
      className="text-white font-medium cursor-text hover:border-b hover:border-white/20"
      onClick={(e) => {
        e.stopPropagation();
        onStartEditing();
      }}
      title="Click to rename"
    >
      {name}
    </span>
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
      className="fixed rounded-lg shadow-2xl py-1 z-50 min-w-[100px]"
      style={{
        left: x,
        top: y,
        background: 'linear-gradient(135deg, #161e2d, #141b29)',
        border: '1px solid rgba(100, 140, 200, 0.2)',
      }}
    >
      <button
        onClick={onDelete}
        className="w-full px-3 py-1.5 text-left text-sm transition-colors"
        style={{ color: 'hsl(0, 70%, 65%)' }}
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
  const toggleChildEnabled = usePatternStore((state) => state.toggleChildEnabled);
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

  const colors = useMemo(() => getLevelColors(sequence.level), [sequence.level]);

  // Playback state for this container
  const isThisPlaying = transport.isPlaying && selection.selectedPatternId === sequence.id;

  // Play or stop this container's pattern
  const handlePlayToggle = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation();

    // If this pattern is currently playing, stop it
    if (isThisPlaying) {
      audioEngine.stop();
      setPlaying(false);
      return;
    }

    // Select this pattern so playback state is connected
    selectPattern(sequence.id);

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
  }, [audioInitialized, transport.bpm, sequence.id, sequence.length, compilePattern, setPlaying, setCurrentBeat, selectPattern, isThisPlaying]);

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

  // Playback state (use isThisPlaying defined above)
  const currentBeat = isThisPlaying ? transport.currentBeat % sequence.length : undefined;

  // Beat offsets for playhead
  const childBeatOffsets = useMemo(() => {
    const offsets: number[] = [];
    let acc = 0;
    for (const child of sequence.children) {
      offsets.push(acc);
      acc += patterns[child.patternId]?.length ?? 0;
    }
    return offsets;
  }, [sequence.children, patterns]);

  // Child refs for HorizontalDragList
  const slotIdsRef = useRef<string[]>([]);
  const slotIdCounterRef = useRef(0);

  const childRefs: ChildRef[] = useMemo(() => {
    const currentChildren = sequence.children;
    const prevIds = slotIdsRef.current;

    if (currentChildren.length > prevIds.length) {
      const newIds = [...prevIds];
      for (let i = prevIds.length; i < currentChildren.length; i++) {
        newIds.push(`slot-${slotIdCounterRef.current++}`);
      }
      slotIdsRef.current = newIds;
    } else if (currentChildren.length < prevIds.length) {
      slotIdsRef.current = prevIds.slice(0, currentChildren.length);
    }

    return currentChildren.map((child, idx) => ({
      id: slotIdsRef.current[idx],
      childId: child.patternId,
    }));
  }, [sequence.children]);

  // Native drag for arrangement timeline
  const handleNativeDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('patternId', sequence.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  // Handle reordering
  const handleReorder = useCallback((reorderedItems: ChildRef[]) => {
    slotIdsRef.current = reorderedItems.map(item => item.id);
    // Map back to SequenceChild objects, preserving enabled state
    const reorderedChildren = reorderedItems.map(item => {
      const originalChild = sequence.children.find(c => c.patternId === item.childId);
      return originalChild || { patternId: item.childId, enabled: true };
    });
    setSequenceChildren(sequence.id, reorderedChildren);
  }, [sequence.id, sequence.children, setSequenceChildren]);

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

  // Determine container visual state
  const getContainerStyle = () => {
    if (isThisPlaying) {
      // Playing state - most prominent, with pulsing glow
      return {
        background: `linear-gradient(135deg, ${colors.bgTintHover}, ${colors.bgTint})`,
        border: `2px solid ${colors.borderSelected}`,
        boxShadow: `0 0 40px -5px ${colors.primary}, inset 0 0 30px -15px ${colors.primary}`,
      };
    }
    if (isSelected) {
      // Selected but not playing
      return {
        background: `linear-gradient(135deg, ${colors.bgTintHover}, ${colors.bgTint})`,
        border: `1px solid ${colors.borderSelected}`,
        boxShadow: `0 0 30px -5px ${colors.primary}`,
      };
    }
    // Default state
    return {
      background: 'linear-gradient(135deg, rgba(25, 35, 55, 0.6), rgba(20, 28, 45, 0.5))',
      border: '1px solid rgba(100, 140, 200, 0.15)',
      boxShadow: 'none',
    };
  };

  const containerStyle = getContainerStyle();

  return (
    <div
      className={`rounded-xl transition-all duration-200 ${!isFirst ? 'mt-4' : ''} ${isThisPlaying ? 'playing-container' : ''}`}
      style={{
        ...containerStyle,
        ['--glow-color' as string]: colors.primary,
      }}
      draggable
      onDragStart={handleNativeDragStart}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-2.5 rounded-t-xl cursor-pointer transition-all duration-200"
        style={{
          borderBottom: `1px solid ${isThisPlaying ? colors.borderSelected : isSelected ? colors.border : 'rgba(100, 140, 200, 0.08)'}`,
          background: isThisPlaying ? colors.bgTintHover : isSelected ? colors.bgTint : 'transparent',
        }}
        onClick={() => selectPattern(sequence.id)}
      >
        <div className="flex items-center gap-2">
          <InlineEditableName
            name={sequence.name}
            onSave={handleRename}
            isEditing={isRenaming}
            onStartEditing={() => setIsRenaming(true)}
            onStopEditing={() => setIsRenaming(false)}
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handlePlayToggle}
            className="p-1 transition-all duration-200"
            style={{ color: isThisPlaying ? colors.primary : isSelected ? colors.primary : 'rgba(140, 160, 200, 0.5)' }}
            title={isThisPlaying ? "Stop pattern" : "Play pattern"}
          >
            {isThisPlaying ? (
              <Pause className="w-4 h-4" fill="currentColor" />
            ) : (
              <Play className="w-4 h-4" fill="currentColor" />
            )}
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); handleDeleteContainer(); }}
            className="transition-colors text-sm"
            style={{ color: 'rgba(140, 160, 200, 0.4)' }}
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
            <div
              className="h-20 border-2 border-dashed rounded-lg flex items-center justify-center w-full"
              style={{ borderColor: 'rgba(100, 140, 200, 0.15)' }}
            >
              <p style={{ color: 'rgba(140, 160, 200, 0.4)' }} className="text-sm">Drag patterns here</p>
            </div>
          }
          renderItem={(item, index, isDragging) => {
            const pattern = patterns[item.childId];
            if (!pattern) return null;
            const childEnabled = sequence.children[index]?.enabled ?? true;

            return (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedItemIndex(index);
                }}
                onContextMenu={(e) => handleContextMenu(e, index)}
                className={`cursor-grab active:cursor-grabbing rounded-sm flex ${isDragging ? 'opacity-90 shadow-lg' : ''}`}
                style={{
                  outline: selectedItemIndex === index ? `2px solid ${colors.primary}` : 'none',
                  outlineOffset: '1px',
                }}
              >
                <PatternBlock
                  pattern={pattern}
                  patterns={patterns}
                  currentBeat={currentBeat}
                  patternStartBeat={childBeatOffsets[index]}
                  showLabel={false}
                  size="medium"
                  enabled={childEnabled}
                  onHitClick={() => toggleChildEnabled(sequence.id, index)}
                />
              </div>
            );
          }}
        />
      </div>

      {/* Context menu */}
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
  const colors = useMemo(
    () => getLevelColors(selectedLevel?.number ?? 1),
    [selectedLevel?.number]
  );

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
      className="flex-1 p-4 overflow-auto"
      onClick={() => setFocusedArea('canvas')}
      style={{
        background: 'radial-gradient(ellipse at top, rgba(40, 65, 110, 0.2) 0%, transparent 60%), linear-gradient(to bottom, #0f1520, #0c1119)',
      }}
    >
      {!selectedLevel ? (
        <div className="h-full flex items-center justify-center">
          <div className="text-center" style={{ color: 'rgba(140, 160, 200, 0.5)' }}>
            <p className="text-lg mb-2">No level selected</p>
            <p className="text-sm">Select a level from the sidebar or add a new one</p>
          </div>
        </div>
      ) : selectedLevel.number === 0 ? (
        <div className="h-full flex items-center justify-center">
          <div className="text-center" style={{ color: 'rgba(140, 160, 200, 0.5)' }}>
            <p className="text-lg mb-2">Primitives</p>
            <p className="text-sm">This is the basic building block (Hit).</p>
            <p className="text-sm mt-2">Go to Level 1 or higher to create patterns.</p>
          </div>
        </div>
      ) : (
        <>
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">{selectedLevel.name}</h2>
            <button
              onClick={handleAddContainer}
              className="px-3 py-1.5 text-xs rounded-lg transition-all duration-200 flex items-center gap-1.5"
              style={{
                background: `linear-gradient(135deg, ${colors.primary}, ${colors.primaryHover})`,
                color: 'white',
              }}
            >
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
              </svg>
              Add
            </button>
          </div>

          {/* Containers */}
          <div className="space-y-0">
            {containers.map((container, index) => (
              <Container key={container.id} sequence={container} isFirst={index === 0} />
            ))}
          </div>

          {containers.length === 0 && (
            <p className="mt-4 text-sm text-center" style={{ color: 'rgba(140, 160, 200, 0.4)' }}>
              No containers yet. Click &quot;Add&quot; to create your first pattern.
            </p>
          )}
        </>
      )}
    </div>
  );
}
