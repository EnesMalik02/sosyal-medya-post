import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createNote, deleteNote, listNotes } from "./api";

const notesKey = ["notes"] as const;

export function useNotes() {
  return useQuery({ queryKey: notesKey, queryFn: listNotes });
}

function useNotesMutation<Input, Output>(mutationFn: (input: Input) => Promise<Output>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notesKey }),
  });
}

export function useCreateNote() {
  return useNotesMutation(createNote);
}

export function useDeleteNote() {
  return useNotesMutation(deleteNote);
}
