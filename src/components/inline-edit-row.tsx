"use client";

import { CheckIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { ClockSpinner } from "@/components/clock-spinner";
import { cn } from "@/lib/utils";

interface InlineEditRowProps {
  title: string;
  draft: string;
  editing: boolean;
  /** Shows the loader on the Save button while a rename is in flight. */
  pending?: boolean;
  editBusy?: boolean;
  onDraftChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
  onEdit: () => void;
  onDelete: () => void;
  deleteLabel: string;
  editLabel?: string;
  maxLength?: number;
  inputLabel?: string;
  /** Custom normal-mode title, e.g. a button that also toggles a task. */
  titleNode?: ReactNode;
  /** Custom delete control, e.g. a confirmation dialog or a row spinner. */
  deleteNode?: ReactNode;
  showEdit?: boolean;
  className?: string;
}

/**
 * One edit interaction for every title in the app: normal mode is title + Edit
 * + Delete; edit mode swaps those two buttons for Save + Cancel in exactly the
 * same 32px slots, so switching modes never shifts the surrounding layout.
 */
export function InlineEditRow({
  title,
  draft,
  editing,
  pending = false,
  editBusy = false,
  onDraftChange,
  onSave,
  onCancel,
  onEdit,
  onDelete,
  deleteLabel,
  editLabel,
  maxLength = 120,
  inputLabel,
  titleNode,
  deleteNode,
  showEdit = true,
  className,
}: InlineEditRowProps) {
  const t = useTranslations("common");
  const actionClass =
    "flex size-8 shrink-0 items-center justify-center rounded-md transition-colors disabled:opacity-50";

  return (
    <span className={cn("flex min-w-0 flex-1 items-center gap-1.5", className)}>
      {editing ? (
        <>
          <input
            value={draft}
            onChange={(event) => onDraftChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") onSave();
              if (event.key === "Escape") onCancel();
            }}
            maxLength={maxLength}
            aria-label={inputLabel ?? t("edit")}
            className="border-input bg-background h-8 min-w-0 flex-1 rounded-md border px-2 text-sm outline-none"
          />
          <button
            type="button"
            onClick={onSave}
            disabled={pending || !draft.trim()}
            aria-label={t("save")}
            title={t("save")}
            className={cn(
              actionClass,
              "bg-primary text-primary-foreground disabled:opacity-50",
            )}
          >
            {pending ? (
              <ClockSpinner size={14} color="var(--primary-foreground)" />
            ) : (
              <CheckIcon className="size-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={pending}
            aria-label={t("cancel")}
            title={t("cancel")}
            className={cn(
              actionClass,
              "text-muted-foreground hover:text-foreground text-xs",
            )}
          >
            ✕
          </button>
        </>
      ) : (
        <>
          {titleNode ?? <span className="min-w-0 flex-1 truncate text-sm">{title}</span>}
          {showEdit && (
            <button
              type="button"
              onClick={onEdit}
              disabled={pending || editBusy}
              aria-label={editLabel ?? t("edit")}
              title={editLabel ?? t("edit")}
              className={cn(actionClass, "text-muted-foreground/50 hover:text-primary")}
            >
              {editBusy ? (
                <ClockSpinner size={14} color="var(--muted-foreground)" />
              ) : (
                <PencilIcon className="size-4" />
              )}
            </button>
          )}
          {deleteNode ?? (
            <button
              type="button"
              onClick={onDelete}
              disabled={pending}
              aria-label={deleteLabel}
              title={deleteLabel}
              className={cn(
                actionClass,
                "text-muted-foreground/50 hover:text-destructive!",
              )}
            >
              <Trash2Icon className="size-4" />
            </button>
          )}
        </>
      )}
    </span>
  );
}
