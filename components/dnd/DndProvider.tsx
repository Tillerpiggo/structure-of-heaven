'use client';

import { ReactNode, useCallback } from 'react';
import {
  DragDropContext,
  DropResult,
  DragStart,
} from '@hello-pangea/dnd';
import { usePatternStore } from '@/lib/store';

// Types for drag data (kept for compatibility)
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
  const addToSequence = usePatternStore((state) => state.addToSequence);
  const removeFromSequence = usePatternStore((state) => state.removeFromSequence);
  const reorderSequence = usePatternStore((state) => state.reorderSequence);
  const patterns = usePatternStore((state) => state.patterns);

  const handleDragEnd = useCallback((result: DropResult) => {
    const { source, destination, draggableId } = result;

    // Dropped outside a droppable
    if (!destination) return;

    // Dropped in same position
    if (
      source.droppableId === destination.droppableId &&
      source.index === destination.index
    ) {
      return;
    }

    // Handle palette drops (draggableId starts with "palette-")
    if (source.droppableId === 'palette') {
      const patternId = draggableId.replace('palette-', '');
      addToSequence(destination.droppableId, patternId, destination.index);
      return;
    }

    // Handle reordering within same container
    if (source.droppableId === destination.droppableId) {
      reorderSequence(source.droppableId, source.index, destination.index);
      return;
    }

    // Handle moving between containers - look up pattern ID from source sequence
    const sourceSequence = patterns[source.droppableId];
    if (sourceSequence && 'children' in sourceSequence) {
      const child = sourceSequence.children[source.index];
      const patternId = typeof child === 'string' ? child : child.patternId;
      removeFromSequence(source.droppableId, source.index);
      addToSequence(destination.droppableId, patternId, destination.index);
    }
  }, [addToSequence, removeFromSequence, reorderSequence, patterns]);

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      {children}
    </DragDropContext>
  );
}
