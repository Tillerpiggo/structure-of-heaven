'use client';

import { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
  DragOverEvent,
  UniqueIdentifier,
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

// Context for sharing drag state
interface DndContextValue {
  activeId: UniqueIdentifier | null;
  activeData: DragData | null;
  overId: UniqueIdentifier | null;
}

const DndStateContext = createContext<DndContextValue>({
  activeId: null,
  activeData: null,
  overId: null,
});

export function useDndState() {
  return useContext(DndStateContext);
}

interface DndProviderProps {
  children: ReactNode;
}

export function DndProvider({ children }: DndProviderProps) {
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);
  const [activeData, setActiveData] = useState<DragData | null>(null);
  const [overId, setOverId] = useState<UniqueIdentifier | null>(null);

  const patterns = usePatternStore((state) => state.patterns);
  const addToSequence = usePatternStore((state) => state.addToSequence);
  const removeFromSequence = usePatternStore((state) => state.removeFromSequence);
  const reorderSequence = usePatternStore((state) => state.reorderSequence);

  // Configure sensors with activation constraint to prevent accidental drags
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5, // 5px movement required to start drag
      },
    })
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const { active } = event;
    setActiveId(active.id);
    setActiveData(active.data.current as DragData);
  }, []);

  const handleDragOver = useCallback((event: DragOverEvent) => {
    const { over } = event;
    setOverId(over?.id ?? null);
  }, []);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;

    setActiveId(null);
    setActiveData(null);
    setOverId(null);

    if (!over) return;

    const dragData = active.data.current as DragData;
    const dropData = over.data.current as {
      type: string;
      sequenceId?: string;
      patternId?: string;
      sourceSequenceId?: string;
      sourceIndex?: number;
      index?: number;
      accepts?: string[];
    };

    if (!dragData) return;

    // Check drop target type
    const isDropOnSortableItem = dropData?.type === 'sequence-item' &&
      dropData.sourceSequenceId !== undefined &&
      dropData.sourceIndex !== undefined;
    const isDropOnEndZone = dropData?.type === 'end-zone' &&
      dropData.sequenceId !== undefined &&
      dropData.index !== undefined;
    const isDropOnContainer = dropData?.type === 'container' &&
      dropData.sequenceId !== undefined;

    // Handle palette item drops
    if (dragData.type === 'palette-item') {
      if (isDropOnEndZone) {
        addToSequence(dropData.sequenceId!, dragData.patternId, dropData.index);
      } else if (isDropOnContainer) {
        addToSequence(dropData.sequenceId!, dragData.patternId, dropData.index);
      } else if (isDropOnSortableItem) {
        addToSequence(dropData.sourceSequenceId!, dragData.patternId, dropData.sourceIndex);
      }
      return;
    }

    // Handle sequence item operations
    if (dragData.type === 'sequence-item') {
      const sourceSequenceId = dragData.sourceSequenceId;
      const sourceIndex = dragData.sourceIndex;

      // Determine target sequence and index
      let targetSequenceId: string;
      let targetIndex: number;

      if (isDropOnEndZone) {
        targetSequenceId = dropData.sequenceId!;
        targetIndex = dropData.index!;
      } else if (isDropOnSortableItem) {
        targetSequenceId = dropData.sourceSequenceId!;
        targetIndex = dropData.sourceIndex!;
      } else if (isDropOnContainer) {
        targetSequenceId = dropData.sequenceId!;
        targetIndex = dropData.index ?? 0;
      } else {
        return;
      }

      if (sourceSequenceId === targetSequenceId) {
        // Reordering within same sequence
        if (sourceIndex !== targetIndex) {
          reorderSequence(sourceSequenceId, sourceIndex, targetIndex);
        }
      } else {
        // Moving between containers
        removeFromSequence(sourceSequenceId, sourceIndex);
        addToSequence(targetSequenceId, dragData.patternId, targetIndex);
      }
    }
  }, [addToSequence, removeFromSequence, reorderSequence]);

  const handleDragCancel = useCallback(() => {
    setActiveId(null);
    setActiveData(null);
    setOverId(null);
  }, []);

  // Get the pattern being dragged for the overlay
  const activePattern = activeData
    ? patterns[activeData.patternId]
    : null;

  return (
    <DndStateContext.Provider value={{ activeId, activeData, overId }}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        {children}

        {/* Drag overlay - shows preview of dragged item */}
        <DragOverlay dropAnimation={null}>
          {activePattern && (
            <div className="shadow-2xl scale-105 pointer-events-none w-fit" style={{ opacity: 0.85 }}>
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
    </DndStateContext.Provider>
  );
}
