import { Eyebrow } from "@/components/typography/eyebrow";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { errorMessage } from "@/lib/api-client";
import { pluralize } from "@/lib/format";
import { useNotes } from "../hooks";
import { NoteForm } from "./note-form";
import { NoteItem } from "./note-item";
import { NotesEmpty, NotesError, NotesLoading } from "./note-list-states";

function NotesContent({ notes }: { notes: ReturnType<typeof useNotes> }) {
  if (notes.isPending) return <NotesLoading />;
  if (notes.isError) {
    return <NotesError message={errorMessage(notes.error)} onRetry={() => void notes.refetch()} />;
  }
  if (notes.data.length === 0) return <NotesEmpty />;
  return (
    <ul className="divide-y">
      {notes.data.map((note) => (
        <NoteItem key={note.id} note={note} />
      ))}
    </ul>
  );
}

export function NotesPanel() {
  const notes = useNotes();
  return (
    <section aria-labelledby="notes-title">
      <Card className="gap-6 py-6 shadow-sm [--card-spacing:--spacing(6)]">
        <CardHeader>
          <Eyebrow>Try the whole app</Eyebrow>
          <CardTitle>
            <h2 id="notes-title" className="text-xl font-semibold tracking-tight">
              Your first idea
            </h2>
          </CardTitle>
          <CardDescription>Save a note. Refresh the page. It will still be here.</CardDescription>
          {notes.isSuccess && (
            <CardAction>
              <Badge variant="secondary">{pluralize(notes.data.length, "note")}</Badge>
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="space-y-6">
          <NoteForm />
          <div aria-live="polite">
            <NotesContent notes={notes} />
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
