import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { site } from "@/app/site";
import { useRecheckWhenSignedOut } from "@/features/admin";
import { getBusinessSettings, saveBusinessSettings, type BusinessProfile } from "./api";

const settingsKey = ["business-settings"] as const;

export function useBusinessSettings() {
  return useQuery({ queryKey: settingsKey, queryFn: getBusinessSettings });
}

export function useSaveBusinessSettings() {
  const queryClient = useQueryClient();
  const recheckWhenSignedOut = useRecheckWhenSignedOut();
  return useMutation({
    mutationFn: saveBusinessSettings,
    onError: recheckWhenSignedOut,
    onSuccess: (saved) => queryClient.setQueryData(settingsKey, saved),
  });
}

export function businessName(profile: Pick<BusinessProfile, "name">): string {
  return profile.name.trim() || site.name.trim();
}
