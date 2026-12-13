import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { problemStatus } from "@/lib/i18n";
import { getAdminSession, setUpAdmin, signInAdmin, signOutAdmin, type AdminSession } from "./api";

export const ADMIN_PATH = "/admin";

const ADMIN_DATA_KEY = ["admin"] as const;
const sessionKey = ["admin-session"] as const;

export function adminQueryKey(...parts: string[]): readonly string[] {
  return [...ADMIN_DATA_KEY, ...parts];
}

export function useAdminSession() {
  return useQuery({ queryKey: sessionKey, queryFn: getAdminSession, staleTime: 0 });
}

export function useRecheckAdminSession() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: sessionKey });
}

export function useRecheckWhenSignedOut() {
  const recheckSession = useRecheckAdminSession();
  return (error: unknown) => {
    if (problemStatus(error) === 401) void recheckSession();
  };
}

function useSessionMutation<Input>(mutationFn: (input: Input) => Promise<AdminSession>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (session) => {
      queryClient.removeQueries({ queryKey: ADMIN_DATA_KEY });
      queryClient.setQueryData(sessionKey, session);
    },
  });
}

export function useSetUpAdmin() {
  return useSessionMutation(setUpAdmin);
}

export function useSignInAdmin() {
  return useSessionMutation(signInAdmin);
}

export function useSignOutAdmin() {
  return useSessionMutation<void>(signOutAdmin);
}
