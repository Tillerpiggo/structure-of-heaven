'use client';

import { useState } from 'react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';

interface Item {
  id: string;
  label: string;
  width: number;
  color: string;
}

const initialItems: Item[] = [
  { id: '1', label: 'Short', width: 80, color: '#ef4444' },
  { id: '2', label: 'Medium Item', width: 140, color: '#3b82f6' },
  { id: '3', label: 'A Longer Item', width: 180, color: '#22c55e' },
  { id: '4', label: 'Tiny', width: 60, color: '#eab308' },
  { id: '5', label: 'Extra Wide', width: 200, color: '#a855f7' },
  { id: '6', label: 'Mid', width: 100, color: '#ec4899' },
];

export default function Experiment3Page() {
  const [items, setItems] = useState<Item[]>(initialItems);

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) return;

    const reordered = Array.from(items);
    const [removed] = reordered.splice(result.source.index, 1);
    reordered.splice(result.destination.index, 0, removed);

    setItems(reordered);
  };

  return (
    <div className="min-h-screen bg-zinc-950 p-8">
      <h1 className="text-2xl font-bold text-white mb-4">@hello-pangea/dnd Horizontal List</h1>
      <p className="text-zinc-400 mb-8">Native library animations - no custom animation code</p>

      <DragDropContext onDragEnd={handleDragEnd}>
        <Droppable droppableId="items" direction="horizontal">
          {(provided, snapshot) => (
            <div
              ref={provided.innerRef}
              {...provided.droppableProps}
              className={`flex items-center p-4 rounded-lg border-2 border-dashed min-h-[100px] transition-colors ${
                snapshot.isDraggingOver
                  ? 'border-emerald-500 bg-emerald-500/10'
                  : 'border-zinc-700 bg-zinc-900/50'
              }`}
            >
              {items.map((item, index) => (
                <Draggable key={item.id} draggableId={item.id} index={index}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.draggableProps}
                      {...provided.dragHandleProps}
                      style={{
                        ...provided.draggableProps.style,
                        width: item.width,
                        backgroundColor: item.color,
                      }}
                      className={`h-16 rounded-lg flex items-center justify-center text-white font-medium text-sm select-none flex-shrink-0 mr-2 ${
                        snapshot.isDragging ? 'shadow-2xl' : ''
                      }`}
                    >
                      {item.label}
                    </div>
                  )}
                </Draggable>
              ))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>

      <div className="mt-8 text-zinc-500 text-sm">
        <p>Order: {items.map(i => i.label).join(' → ')}</p>
      </div>

      <div className="mt-4 text-zinc-600 text-xs">
        <p>All animations handled natively by @hello-pangea/dnd</p>
      </div>
    </div>
  );
}
