'use client';

import { ReactNode, useId } from 'react';
import {
  DragDropContext,
  Droppable,
  Draggable,
  DropResult,
} from '@hello-pangea/dnd';

export interface HorizontalDragListProps<T extends { id: string }> {
  items: T[];
  onReorder: (items: T[]) => void;
  renderItem: (item: T, index: number, isDragging: boolean) => ReactNode;
  droppableId?: string;
  className?: string;
  itemClassName?: string;
  isDragDisabled?: boolean;
  emptyState?: ReactNode;
}

export function HorizontalDragList<T extends { id: string }>({
  items,
  onReorder,
  renderItem,
  droppableId,
  className = '',
  itemClassName = '',
  isDragDisabled = false,
  emptyState,
}: HorizontalDragListProps<T>) {
  const generatedId = useId();
  const effectiveDroppableId = droppableId ?? generatedId;

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    if (result.source.index === result.destination.index) return;

    const reordered = Array.from(items);
    const [removed] = reordered.splice(result.source.index, 1);
    reordered.splice(result.destination.index, 0, removed);

    onReorder(reordered);
  };

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <Droppable droppableId={effectiveDroppableId} direction="horizontal">
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={className}
            data-is-dragging-over={snapshot.isDraggingOver}
          >
            {items.length === 0 && !snapshot.isDraggingOver && emptyState ? (
              emptyState
            ) : (
              <>
                {items.map((item, index) => (
                  <Draggable
                    key={item.id}
                    draggableId={item.id}
                    index={index}
                    isDragDisabled={isDragDisabled}
                  >
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                        {...provided.dragHandleProps}
                        style={provided.draggableProps.style}
                        className={`mr-2 ${itemClassName}`}
                      >
                        {renderItem(item, index, snapshot.isDragging)}
                      </div>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </>
            )}
          </div>
        )}
      </Droppable>
    </DragDropContext>
  );
}
