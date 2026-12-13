import { LoaderCircle, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/lib/api-client";
import { NOTE_TEXT_MAX_LENGTH } from "../api";
import { useCreateNote } from "../hooks";

export function NoteForm() {
  const [text, setText] = useState("");
  const createNote = useCreateNote();
  const trimmed = text.trim();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!trimmed || createNote.isPending) return;
    createNote.mutate({ text: trimmed }, { onSuccess: () => setText("") });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-2">
      <Label htmlFor="note-text">What would you like to build?</Label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="note-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={NOTE_TEXT_MAX_LENGTH}
          placeholder="An idea worth building…"
          autoComplete="off"
          aria-describedby="note-text-hint"
          aria-invalid={createNote.isError || undefined}
          className="h-10"
        />
        <Button type="submit" className="h-10 px-4" disabled={!trimmed || createNote.isPending}>
          {createNote.isPending ? (
            <LoaderCircle className="animate-spin" aria-hidden />
          ) : (
            <Plus aria-hidden />
          )}
          Save note
        </Button>
      </div>
      <p id="note-text-hint" className="text-xs text-muted-foreground tabular-nums">
        {text.length}/{NOTE_TEXT_MAX_LENGTH}
      </p>
      {createNote.isError && (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage(createNote.error)}
        </p>
      )}
    </form>
  );
}
