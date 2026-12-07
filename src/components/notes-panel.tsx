"use client";

import { FeatherIcon, Trash2Icon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { createNote, deleteNote } from "@/actions/notes";
import { ClockSpinner } from "@/components/clock-spinner";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Textarea } from "@/components/ui/textarea";

export interface NoteData {
  id: string;
  content: string;
  createdAt: string; // ISO string
}

interface NotesPanelProps {
  kind: "WEEK" | "MONTH" | "YEAR";
  startDate: string;
  notes: NoteData[];
}

const COPY_KEYS = {
  WEEK: { placeholder: "placeholderWeek", empty: "emptyWeek" },
  MONTH: { placeholder: "placeholderMonth", empty: "emptyMonth" },
  YEAR: { placeholder: "placeholderYear", empty: "emptyYear" },
} as const;

export function NotesPanel({ kind, startDate, notes }: NotesPanelProps) {
  const t = useTranslations("notesPanel");
  const tError = useTranslations("errors");
  const format = useFormatter();
  const [, startTransition] = useTransition();
  const [content, setContent] = useState("");
  const [localGone, setLocalGone] = useState<Set<string>>(new Set());

  // Saving and deleting have independent pending states.
  const [saving, setSaving] = useState(false);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const savingRef = useRef(false);
  const deletingRef = useRef(new Set<string>());

  const list = notes.filter((n) => !localGone.has(n.id));

  function submit() {
    const c = content.trim();
    if (!c || savingRef.current) return;
    setContent("");
    savingRef.current = true;
    setSaving(true);
    startTransition(async () => {
      try {
        const res = await createNote(kind, startDate, c);
        if (!res.ok) {
          setContent(c);
          toast.error(tError(res.error));
        } else {
          toast.success(t("savedToast"));
        }
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
    });
  }

  function remove(id: string) {
    if (deletingRef.current.has(id)) return;
    deletingRef.current.add(id);
    setDeletingIds((prev) => new Set(prev).add(id));
    startTransition(async () => {
      try {
        await deleteNote(id);
        setLocalGone((prev) => new Set(prev).add(id));
      } finally {
        deletingRef.current.delete(id);
        setDeletingIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <Textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={t(COPY_KEYS[kind].placeholder)}
          rows={3}
          maxLength={4000}
          className="bg-input/20 resize-none"
        />
        <div className="flex justify-end">
          <Button
            type="button"
            onClick={() => void submit()}
            size="sm"
            disabled={saving || !content.trim()}
            style={saving ? { opacity: 1 } : undefined}
          >
            {saving ? (
              <ClockSpinner size={18} color="var(--primary-foreground)" />
            ) : (
              <FeatherIcon data-icon="inline-start" />
            )}
            {t("save")}
          </Button>
        </div>
      </div>

      <ul className="flex flex-col gap-2">
        {list.length === 0 && (
          <li>
            <Empty className="py-4">
              <EmptyHeader>
                <EmptyTitle>{t(COPY_KEYS[kind].empty)}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          </li>
        )}
        {list
          .slice()
          .reverse()
          .map((n) => {
            const deleting = deletingIds.has(n.id);
            return (
              <li
                key={n.id}
                className="group/note border-border/60 bg-card/60 relative rounded-lg border px-3 py-2.5"
              >
                <p className="text-foreground/90 text-sm leading-relaxed whitespace-pre-wrap">
                  {n.content}
                </p>
                <p className="text-muted-foreground mt-1.5 font-mono text-[10px]">
                  {format.dateTime(new Date(n.createdAt), {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
                <button
                  type="button"
                  onClick={() => remove(n.id)}
                  disabled={deleting}
                  aria-label={t("deleteNote")}
                  className="group-hover/note:text-muted-foreground hover:text-destructive! absolute end-2 top-2 flex size-6 items-center justify-center rounded-md text-transparent transition-all disabled:opacity-50"
                >
                  {deleting ? (
                    <ClockSpinner size={14} />
                  ) : (
                    <Trash2Icon className="size-3.5" />
                  )}
                </button>
              </li>
            );
          })}
      </ul>
    </div>
  );
}
