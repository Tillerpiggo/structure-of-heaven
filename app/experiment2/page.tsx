"use client";

import { useState } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
  defaultDropAnimationSideEffects,
} from "@dnd-kit/core";
import type { DropAnimation } from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  horizontalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface Item {
  id: string;
  label: string;
  width: number;
  color: string;
}

const initialItems: Item[] = [
  { id: "1", label: "Short", width: 80, color: "#ef4444" },
  { id: "2", label: "Medium Item", width: 140, color: "#f97316" },
  { id: "3", label: "A Longer Item Here", width: 180, color: "#eab308" },
  { id: "4", label: "Tiny", width: 60, color: "#22c55e" },
  { id: "5", label: "Extra Wide Content", width: 200, color: "#3b82f6" },
  { id: "6", label: "Mid", width: 100, color: "#8b5cf6" },
];

function SortableItem({ item, isDragging }: { item: Item; isDragging: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    width: item.width,
    height: 60,
    backgroundColor: item.color,
    opacity: isDragging ? 0.3 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="shrink-0 rounded-lg flex items-center justify-center font-medium text-white cursor-grab active:cursor-grabbing select-none px-4"
    >
      {item.label}
    </div>
  );
}

function DragOverlayItem({ item }: { item: Item }) {
  return (
    <div
      className="shrink-0 rounded-lg flex items-center justify-center font-medium text-white shadow-2xl px-4"
      style={{
        width: item.width,
        height: 60,
        backgroundColor: item.color,
        transform: "scale(1.05)",
      }}
    >
      {item.label}
    </div>
  );
}

const dropAnimation: DropAnimation = {
  sideEffects: defaultDropAnimationSideEffects({
    styles: {
      active: {
        opacity: "0.5",
      },
    },
  }),
  keyframes({ transform }) {
    return [
      { transform: CSS.Transform.toString(transform.initial), scale: "1.05" },
      { transform: CSS.Transform.toString(transform.final), scale: "1" },
    ];
  },
  duration: 200,
  easing: "ease-out",
};

export default function Experiment2Page() {
  const [items, setItems] = useState<Item[]>(initialItems);
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    })
  );

  const activeItem = activeId ? items.find((i) => i.id === activeId) : null;

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <h1 className="text-2xl font-bold text-white mb-2">
        Experiment 2: Fluid Horizontal Drag & Drop
      </h1>
      <p className="text-gray-400 mb-8">
        Drag items horizontally to reorder.
      </p>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={(event) => setActiveId(String(event.active.id))}
        onDragEnd={(event) => {
          const { active, over } = event;
          setActiveId(null);

          if (over && active.id !== over.id) {
            setItems((items) => {
              const oldIndex = items.findIndex((i) => i.id === active.id);
              const newIndex = items.findIndex((i) => i.id === over.id);
              return arrayMove(items, oldIndex, newIndex);
            });
          }
        }}
      >
        <SortableContext items={items} strategy={horizontalListSortingStrategy}>
          <div className="flex items-center gap-3 bg-gray-900 rounded-xl p-4 min-h-[100px]">
            {items.map((item) => (
              <SortableItem
                key={item.id}
                item={item}
                isDragging={activeId === item.id}
              />
            ))}
          </div>
        </SortableContext>

        <DragOverlay dropAnimation={dropAnimation}>
          {activeItem && <DragOverlayItem item={activeItem} />}
        </DragOverlay>
      </DndContext>

      <div className="mt-8 text-gray-500 text-sm font-mono">
        <div>Order: [{items.map((i) => i.id).join(", ")}]</div>
      </div>
    </div>
  );
}
