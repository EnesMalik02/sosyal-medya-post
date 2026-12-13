import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { MemberSession } from "@/lib/contracts";
import { fetchMemberSession, registerMember, signInMember, signOutMember } from "./api";

export const memberSessionKey = ["member-session"] as const;

export function useMemberSession() {
  return useQuery({ queryKey: memberSessionKey, queryFn: fetchMemberSession, staleTime: 60_000 });
}

function useSessionMutation<Input>(mutationFn: (input: Input) => Promise<MemberSession>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (session) => queryClient.setQueryData(memberSessionKey, session),
  });
}

export function useRegisterMember() {
  return useSessionMutation(registerMember);
}

export function useSignInMember() {
  return useSessionMutation(signInMember);
}

export function useSignOutMember() {
  return useSessionMutation(signOutMember);
}
