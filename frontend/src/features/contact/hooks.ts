import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminQueryKey, useRecheckWhenSignedOut } from "@/features/admin";
import {
  changeContactStatus,
  listContactMessages,
  sendContactMessage,
  type ContactMessage,
} from "./api";

const INBOX_REFRESH_MS = 60_000;
const messagesKey = adminQueryKey("contact-messages");

export function useSendContactMessage() {
  return useMutation({ mutationFn: sendContactMessage });
}

export function useContactMessages() {
  return useQuery({
    queryKey: messagesKey,
    queryFn: listContactMessages,
    refetchInterval: INBOX_REFRESH_MS,
  });
}

export function useUnreadContactCount(): number {
  const { data } = useContactMessages();
  return data?.filter((message) => message.status === "new").length ?? 0;
}

export function useChangeContactStatus() {
  const queryClient = useQueryClient();
  const recheckWhenSignedOut = useRecheckWhenSignedOut();
  return useMutation({
    mutationFn: changeContactStatus,
    onError: recheckWhenSignedOut,
    onSuccess: (updated) =>
      queryClient.setQueryData<ContactMessage[]>(messagesKey, (messages) =>
        messages?.map((message) => (message.id === updated.id ? updated : message)),
      ),
  });
}
