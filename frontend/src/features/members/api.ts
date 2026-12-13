import { apiRequest, jsonBody } from "@/lib/api-client";
import {
  memberSessionSchema,
  registerMemberSchema,
  signInMemberSchema,
  type MemberSession,
  type RegisterMemberInput,
  type SignInMemberInput,
} from "@/lib/contracts";

export function fetchMemberSession(): Promise<MemberSession> {
  return apiRequest("/members/session", memberSessionSchema);
}

export function registerMember(input: RegisterMemberInput): Promise<MemberSession> {
  return apiRequest(
    "/members/register",
    memberSessionSchema,
    jsonBody("POST", registerMemberSchema.parse(input)),
  );
}

export function signInMember(input: SignInMemberInput): Promise<MemberSession> {
  return apiRequest(
    "/members/sign-in",
    memberSessionSchema,
    jsonBody("POST", signInMemberSchema.parse(input)),
  );
}

export function signOutMember(): Promise<MemberSession> {
  return apiRequest("/members/sign-out", memberSessionSchema, jsonBody("POST", {}));
}
