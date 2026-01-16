'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Pattern } from '@/lib/types';
import { PatternBlock } from '../PatternBlock';
import { SequenceItemDragData } from './DndProvider';

interface SortableSequenceItemProps {
  id: string;
  pattern: Pattern;
  patterns: Record<string, Pattern>;
  sequenceId: string;
  index: number;
  isSelected: boolean;
  onSelect: () => void;
  onContextMenu: (e: React.MouseEvent) => void;
  currentBeat?: number;
  patternStartBeat?: number;
}

export function SortableSequenceItem({
  id,
  pattern,
  patterns,
  sequenceId,
  index,
  isSelected,
  onSelect,
  onContextMenu,
  currentBeat,
  patternStartBeat,
}: SortableSequenceItemProps) {
  const dragData: SequenceItemDragData = {
    type: 'sequence-item',
    patternId: pattern.id,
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
    id,
    data: dragData,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 1000 : 'auto',
  };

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
      className={`cursor-grab active:cursor-grabbing transition-shadow ${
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
