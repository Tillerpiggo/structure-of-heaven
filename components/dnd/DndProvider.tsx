'use client';

import { useState, useCallback, ReactNode } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
} from '@dnd-kit/core';
import { usePatternStore } from '@/lib/store';
import { PatternBlock } from '../PatternBlock';

// Types for drag data
export interface PaletteDragData {
  type: 'palette-item';
  patternId: string;
}

export interface SequenceItemDragData {
  type: 'sequence-item';
  patternId: string;
  sourceSequenceId: string;
  sourceIndex: number;
}

export type DragData = PaletteDragData | SequenceItemDragData;

interface DndProviderProps {
  children: ReactNode;
}

export function DndProvider({ children }: DndProviderProps) {
  const [activeData, setActiveData] = useState<DragData | null>(null);

  const patterns = usePatternStore((state) => state.patterns);
  const addToSequence = usePatternStore((state) => state.addToSequence);
  const removeFromSequence = usePatternStore((state) => state.removeFromSequence);
  const reorderSequence = usePatternStore((state) => state.reorderSequence);

  // Configure sensors - 5px movement required to start drag
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    })
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveData(event.active.data.current as DragData);
  }, []);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    setActiveData(null);

    if (!over) return;

    const dragData = active.data.current as DragData;
    const dropData = over.data.current as {
      type: string;
      sequenceId?: string;
      sourceSequenceId?: string;
      sourceIndex?: number;
      index?: number;
    };

    if (!dragData || !dropData) return;

    // Handle palette item drops (from right panel)
    if (dragData.type === 'palette-item') {
      if (dropData.type === 'end-zone' && dropData.sequenceId !== undefined) {
        addToSequence(dropData.sequenceId, dragData.patternId, dropData.index);
      } else if (dropData.type === 'sequence-item' && dropData.sourceSequenceId !== undefined) {
        addToSequence(dropData.sourceSequenceId, dragData.patternId, dropData.sourceIndex);
      }
      return;
    }

    // Handle sequence item reordering/moving
    if (dragData.type === 'sequence-item') {
      const sourceSeq = dragData.sourceSequenceId;
      const sourceIdx = dragData.sourceIndex;

      // Dropped on end zone
      if (dropData.type === 'end-zone' && dropData.sequenceId !== undefined) {
        const targetSeq = dropData.sequenceId;
        const targetIdx = dropData.index ?? 0;

        if (sourceSeq === targetSeq) {
          if (sourceIdx !== targetIdx) {
            reorderSequence(sourceSeq, sourceIdx, targetIdx);
          }
        } else {
          removeFromSequence(sourceSeq, sourceIdx);
          addToSequence(targetSeq, dragData.patternId, targetIdx);
        }
        return;
      }

      // Dropped on another sortable item
      if (dropData.type === 'sequence-item' && dropData.sourceSequenceId !== undefined) {
        const targetSeq = dropData.sourceSequenceId;
        const targetIdx = dropData.sourceIndex ?? 0;

        if (sourceSeq === targetSeq) {
          if (sourceIdx !== targetIdx) {
            reorderSequence(sourceSeq, sourceIdx, targetIdx);
          }
        } else {
          removeFromSequence(sourceSeq, sourceIdx);
          addToSequence(targetSeq, dragData.patternId, targetIdx);
        }
      }
    }
  }, [addToSequence, removeFromSequence, reorderSequence]);

  const handleDragCancel = useCallback(() => {
    setActiveData(null);
  }, []);

  // Get the pattern being dragged for the overlay
  const activePattern = activeData ? patterns[activeData.patternId] : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      {children}

      {/* Drag overlay - shows preview at cursor */}
      <DragOverlay dropAnimation={null}>
        {activePattern && (
          <div className="shadow-2xl scale-105 pointer-events-none opacity-85">
            <PatternBlock
              pattern={activePattern}
              patterns={patterns}
              showLabel={false}
              size={activeData?.type === 'palette-item' ? 'small' : 'medium'}
            />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
