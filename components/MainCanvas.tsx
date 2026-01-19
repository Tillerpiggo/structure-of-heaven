'use client';

import { usePatternStore } from '@/lib/store';
import { isSequencePattern, isAtomPattern, SequencePattern, getPatternTemporalLength } from '@/lib/types';
import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { HorizontalDragList } from './dnd';
import { PatternBlock } from './PatternBlock';
import { Play, Pause, Plus, X } from 'lucide-react';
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
  const removeFromSequenceAtTrack = usePatternStore((state) => state.removeFromSequenceAtTrack);
  const removeGroupFromSequenceAtTrack = usePatternStore((state) => state.removeGroupFromSequenceAtTrack);
  const getGroupIndicesAtTrack = usePatternStore((state) => state.getGroupIndicesAtTrack);
  const setSequenceChildren = usePatternStore((state) => state.setSequenceChildren);
  const setSequenceTrackChildren = usePatternStore((state) => state.setSequenceTrackChildren);
  const toggleChildEnabled = usePatternStore((state) => state.toggleChildEnabled);
  const toggleChildEnabledAtTrack = usePatternStore((state) => state.toggleChildEnabledAtTrack);
  const addToSequence = usePatternStore((state) => state.addToSequence);
  const addToSequenceAtTrack = usePatternStore((state) => state.addToSequenceAtTrack);
  const addTrackToSequence = usePatternStore((state) => state.addTrackToSequence);
  const removeTrackFromSequence = usePatternStore((state) => state.removeTrackFromSequence);
  const deletePattern = usePatternStore((state) => state.deletePattern);
  const getDependents = usePatternStore((state) => state.getDependents);
  const selectPattern = usePatternStore((state) => state.selectPattern);
  const compilePattern = usePatternStore((state) => state.compilePattern);
  const setPlaying = usePatternStore((state) => state.setPlaying);
  const setCurrentBeat = usePatternStore((state) => state.setCurrentBeat);
  const setCurrentLoopIteration = usePatternStore((state) => state.setCurrentLoopIteration);
  const toggleEveryOtherGateAtTrack = usePatternStore((state) => state.toggleEveryOtherGateAtTrack);

  const [isRenaming, setIsRenaming] = useState(false);
  const [selectedItem, setSelectedItem] = useState<{ track: number; index: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; track: number; index: number } | null>(null);
  const [audioInitialized, setAudioInitialized] = useState(false);

  const colors = useMemo(() => getLevelColors(sequence.level), [sequence.level]);
  const trackCount = sequence.trackCount ?? 1;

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
      audioEngine.setLoopIterationCallback(setCurrentLoopIteration);
      setAudioInitialized(true);
    }

    const events = compilePattern(sequence.id);
    audioEngine.scheduleEvents(events, sequence.length, true);
    audioEngine.play();
    setPlaying(true);
  }, [audioInitialized, transport.bpm, sequence.id, sequence.length, compilePattern, setPlaying, setCurrentBeat, setCurrentLoopIteration, selectPattern, isThisPlaying]);

  // Handle keyboard delete - removes entire group (4-pack)
  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (selectedItem !== null && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault();
        removeGroupFromSequenceAtTrack(sequence.id, selectedItem.track, selectedItem.index);
        setSelectedItem(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedItem, sequence.id, removeGroupFromSequenceAtTrack]);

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

  const handleContextMenu = (e: React.MouseEvent, track: number, index: number) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, track, index });
    setSelectedItem({ track, index });
  };

  const handleDeleteItem = () => {
    if (contextMenu) {
      removeGroupFromSequenceAtTrack(sequence.id, contextMenu.track, contextMenu.index);
      setContextMenu(null);
      setSelectedItem(null);
    }
  };

  const handleAddTrack = (e: React.MouseEvent) => {
    e.stopPropagation();
    addTrackToSequence(sequence.id);
  };

  const handleRemoveTrack = (e: React.MouseEvent, trackIndex: number) => {
    e.stopPropagation();
    removeTrackFromSequence(sequence.id, trackIndex);
  };

  // Playback state (use isThisPlaying defined above)
  const currentBeat = isThisPlaying ? transport.currentBeat % sequence.length : undefined;

  // Get children grouped by track
  const childrenByTrack = useMemo(() => {
    const byTrack = new Map<number, typeof sequence.children>();
    for (const child of sequence.children) {
      const track = child.track ?? 0;
      if (!byTrack.has(track)) {
        byTrack.set(track, []);
      }
      byTrack.get(track)!.push(child);
    }
    return byTrack;
  }, [sequence.children]);

  // Beat offsets for playhead (per track)
  const beatOffsetsByTrack = useMemo(() => {
    const result = new Map<number, number[]>();
    for (const [track, children] of childrenByTrack) {
      const offsets: number[] = [];
      let acc = 0;
      for (const child of children) {
        offsets.push(acc);
        acc += patterns[child.patternId]?.length ?? 0;
      }
      result.set(track, offsets);
    }
    return result;
  }, [childrenByTrack, patterns]);

  // Child refs for HorizontalDragList (per track)
  const slotIdsByTrackRef = useRef<Map<number, string[]>>(new Map());
  const slotIdCounterRef = useRef(0);

  const childRefsByTrack = useMemo(() => {
    const result = new Map<number, ChildRef[]>();

    for (let track = 0; track < trackCount; track++) {
      const trackChildren = childrenByTrack.get(track) || [];
      const prevIds = slotIdsByTrackRef.current.get(track) || [];

      let newIds: string[];
      if (trackChildren.length > prevIds.length) {
        newIds = [...prevIds];
        for (let i = prevIds.length; i < trackChildren.length; i++) {
          newIds.push(`slot-${slotIdCounterRef.current++}`);
        }
      } else if (trackChildren.length < prevIds.length) {
        newIds = prevIds.slice(0, trackChildren.length);
      } else {
        newIds = prevIds;
      }

      slotIdsByTrackRef.current.set(track, newIds);

      result.set(track, trackChildren.map((child, idx) => ({
        id: newIds[idx],
        childId: child.patternId,
      })));
    }

    return result;
  }, [childrenByTrack, trackCount]);

  // Native drag for arrangement timeline
  const handleNativeDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('patternId', sequence.id);
    e.dataTransfer.effectAllowed = 'copy';
  };

  // Handle reordering within a track
  const handleReorderTrack = useCallback((track: number, reorderedItems: ChildRef[]) => {
    const newIds = reorderedItems.map(item => item.id);
    slotIdsByTrackRef.current.set(track, newIds);

    // Map back to SequenceChild objects, preserving enabled state and track
    const trackChildren = childrenByTrack.get(track) || [];
    const reorderedChildren = reorderedItems.map(item => {
      const originalChild = trackChildren.find(c => c.patternId === item.childId);
      return originalChild || { patternId: item.childId, enabled: false, track };
    });
    setSequenceTrackChildren(sequence.id, track, reorderedChildren);
  }, [sequence.id, childrenByTrack, setSequenceTrackChildren]);

  // Handle native drops from palette to a specific track
  const handleDropToTrack = useCallback((track: number, e: React.DragEvent) => {
    e.preventDefault();
    const patternId = e.dataTransfer.getData('patternId');
    if (patternId && patterns[patternId]) {
      addToSequenceAtTrack(sequence.id, patternId, track);
    }
  }, [sequence.id, patterns, addToSequenceAtTrack]);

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
            onClick={handleAddTrack}
            className="px-2 py-0.5 text-xs rounded flex items-center gap-1 transition-colors hover:bg-white/10"
            style={{ color: 'rgba(140, 160, 200, 0.6)' }}
            title="Add track"
          >
            <Plus className="w-3 h-3" />
            Track
          </button>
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

      {/* Multi-track sequence area */}
      <div
        onClick={() => setSelectedItem(null)}
        className="p-3"
      >
        {/* Track rows */}
        <div className="space-y-1">
          {Array.from({ length: trackCount }, (_, trackIndex) => {
            const trackChildRefs = childRefsByTrack.get(trackIndex) || [];
            const trackChildren = childrenByTrack.get(trackIndex) || [];
            const trackBeatOffsets = beatOffsetsByTrack.get(trackIndex) || [];

            return (
              <div
                key={trackIndex}
                className="flex items-center gap-2"
                onDrop={(e) => handleDropToTrack(trackIndex, e)}
                onDragOver={handleDragOver}
              >
                {/* Track label */}
                <div
                  className="w-8 h-8 flex items-center justify-center text-xs font-medium rounded"
                  style={{
                    backgroundColor: 'rgba(100, 140, 200, 0.1)',
                    color: 'rgba(140, 160, 200, 0.6)',
                  }}
                  title={`Track ${trackIndex + 1}`}
                >
                  T{trackIndex + 1}
                </div>

                {/* Track content */}
                <div className="flex-1 min-h-[40px]">
                  <HorizontalDragList
                    items={trackChildRefs}
                    onReorder={(items) => handleReorderTrack(trackIndex, items)}
                    className="flex items-center min-w-max min-h-[40px] overflow-x-auto"
                    itemClassName="flex-shrink-0"
                    emptyState={
                      <div
                        className="h-8 border border-dashed rounded flex items-center justify-center flex-1"
                        style={{ borderColor: 'rgba(100, 140, 200, 0.15)', minWidth: '100px' }}
                      >
                        <p style={{ color: 'rgba(140, 160, 200, 0.3)' }} className="text-xs">Drop here</p>
                      </div>
                    }
                    renderItem={(item, index, isDragging) => {
                      const pattern = patterns[item.childId];
                      if (!pattern) return null;
                      const childEnabled = trackChildren[index]?.enabled ?? false;

                      // Check if this item is part of the selected group
                      const groupIndices = selectedItem?.track === trackIndex
                        ? getGroupIndicesAtTrack(sequence.id, trackIndex, selectedItem.index)
                        : [];
                      const isInSelectedGroup = groupIndices.includes(index);
                      const isGroupStart = isInSelectedGroup && groupIndices[0] === index;
                      const groupSize = groupIndices.length;

                      // Calculate group width for the overlay
                      // Each cell width = pattern.length * unitSize, plus gaps between cells
                      const unitSize = 28; // medium size
                      const gap = 2;
                      const getGroupWidth = () => {
                        if (!isGroupStart || groupSize <= 1) return 0;
                        let totalWidth = 0;
                        for (const gi of groupIndices) {
                          const groupPattern = patterns[trackChildren[gi]?.patternId];
                          if (groupPattern) {
                            // Get the flattened atoms to calculate actual rendered width
                            const childPatternLength = groupPattern.length;
                            totalWidth += childPatternLength * unitSize + (childPatternLength - 1) * gap;
                          }
                        }
                        // Add gaps between cells
                        totalWidth += (groupSize - 1) * gap;
                        return totalWidth;
                      };

                      return (
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedItem({ track: trackIndex, index });
                          }}
                          onContextMenu={(e) => handleContextMenu(e, trackIndex, index)}
                          className={`cursor-grab active:cursor-grabbing rounded-sm flex ${isDragging ? 'opacity-90 shadow-lg' : ''}`}
                          style={{ position: 'relative' }}
                        >
                          {/* Group selection overlay - only render on the first cell of the group */}
                          {isGroupStart && groupSize > 1 && (
                            <div
                              style={{
                                position: 'absolute',
                                left: -2,
                                top: -2,
                                width: getGroupWidth() + 4,
                                height: 'calc(100% + 4px)',
                                outline: `2px solid ${colors.primary}`,
                                outlineOffset: '1px',
                                borderRadius: '4px',
                                pointerEvents: 'none',
                                zIndex: 10,
                              }}
                            />
                          )}
                          {/* Single cell selection (when not in a multi-cell group) */}
                          {isInSelectedGroup && groupSize === 1 && (
                            <div
                              style={{
                                position: 'absolute',
                                left: -2,
                                top: -2,
                                width: 'calc(100% + 4px)',
                                height: 'calc(100% + 4px)',
                                outline: `2px solid ${colors.primary}`,
                                outlineOffset: '1px',
                                borderRadius: '4px',
                                pointerEvents: 'none',
                                zIndex: 10,
                              }}
                            />
                          )}
                          <PatternBlock
                            pattern={pattern}
                            patterns={patterns}
                            currentBeat={currentBeat}
                            patternStartBeat={trackBeatOffsets[index]}
                            showLabel={false}
                            size="medium"
                            enabled={childEnabled}
                            onHitClick={() => toggleChildEnabledAtTrack(sequence.id, trackIndex, index)}
                            viewLevel={sequence.level}
                            // EveryOther specific props
                            everyOtherGates={
                              isAtomPattern(pattern) && pattern.atomType === 'everyOther'
                                ? trackChildren[index]?.everyOtherGates
                                : undefined
                            }
                            currentLoopIndex={
                              isAtomPattern(pattern) && pattern.atomType === 'everyOther' && isThisPlaying
                                ? transport.currentLoopIteration
                                : undefined
                            }
                            onEveryOtherGateToggle={
                              isAtomPattern(pattern) && pattern.atomType === 'everyOther'
                                ? (gateIndex) => toggleEveryOtherGateAtTrack(sequence.id, trackIndex, index, gateIndex)
                                : undefined
                            }
                          />
                        </div>
                      );
                    }}
                  />
                </div>

                {/* Remove track button (only show if more than 1 track) */}
                {trackCount > 1 && (
                  <button
                    onClick={(e) => handleRemoveTrack(e, trackIndex)}
                    className="w-5 h-5 flex items-center justify-center rounded opacity-0 hover:opacity-100 transition-opacity"
                    style={{ backgroundColor: 'rgba(200, 100, 100, 0.2)' }}
                    title="Remove track"
                  >
                    <X className="w-3 h-3" style={{ color: 'rgba(200, 100, 100, 0.8)' }} />
                  </button>
                )}
              </div>
            );
          })}
        </div>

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
