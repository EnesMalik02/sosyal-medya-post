import { LoaderCircle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import type { Note } from "../api";
import { useDeleteNote } from "../hooks";

export function NoteItem({ note }: { note: Note }) {
  const deleteNote = useDeleteNote();
  return (
    <li className="flex items-start justify-between gap-4 py-4">
      <div className="min-w-0 space-y-1">
        <p className="text-sm leading-relaxed break-words">{note.text}</p>
        <time dateTime={note.createdAt} className="text-xs text-muted-foreground">
          {formatDateTime(note.createdAt)}
        </time>
        {deleteNote.isError && (
          <p role="alert" className="text-xs text-destructive">
            {errorMessage(deleteNote.error)}
          </p>
        )}
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Delete note: ${note.text}`}
        disabled={deleteNote.isPending}
        onClick={() => deleteNote.mutate(note.id)}
      >
        {deleteNote.isPending ? (
          <LoaderCircle className="animate-spin" aria-hidden />
        ) : (
          <Trash2 aria-hidden />
        )}
      </Button>
    </li>
  );
}
