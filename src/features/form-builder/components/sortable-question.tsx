"use client";

import { Copy, GripVertical, Trash2 } from "lucide-react";
import { useSortable } from "@dnd-kit/react/sortable";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getQuestionTypeDefinition } from "@/lib/form-definition";
import type { QuestionDefinition } from "@/lib/form-definition";

type SortableQuestionProps = {
  question: QuestionDefinition;
  index: number;
  selected: boolean;
  disabled: boolean;
  canDuplicate: boolean;
  onSelect: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
};

export function SortableQuestion({
  question,
  index,
  selected,
  disabled,
  canDuplicate,
  onSelect,
  onDuplicate,
  onDelete,
}: SortableQuestionProps) {
  const { ref, handleRef, isDragging } = useSortable({
    id: question.id,
    index,
    disabled,
  });
  const type = getQuestionTypeDefinition(question.type);

  return (
    <li
      ref={ref}
      className={cn(
        "min-w-0 rounded-xl border bg-card p-3 transition-colors",
        selected ? "border-primary ring-2 ring-primary/15" : "border-border",
        isDragging && "opacity-60",
      )}
    >
      <div className="flex min-w-0 items-start gap-2">
        <button
          ref={handleRef}
          type="button"
          disabled={disabled}
          aria-label={`Reorder ${question.title || "untitled question"}`}
          title="Drag or press Space to reorder"
          className="mt-0.5 inline-flex size-9 shrink-0 touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          <GripVertical aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-pressed={selected}
          onClick={onSelect}
          className="min-w-0 flex-1 rounded-md p-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span className="block text-xs font-medium text-muted-foreground">
            Question {index + 1} · {type.displayName}
          </span>
          <span className="mt-1 block break-words font-medium">
            {question.title || "Untitled question"}
          </span>
          <span className="mt-1 block text-xs text-muted-foreground">
            {question.required ? "Required" : "Optional"}
          </span>
        </button>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Duplicate question ${index + 1}`}
            disabled={disabled || !canDuplicate}
            onClick={onDuplicate}
          >
            <Copy aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Delete question ${index + 1}`}
            disabled={disabled}
            onClick={onDelete}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      </div>
    </li>
  );
}
