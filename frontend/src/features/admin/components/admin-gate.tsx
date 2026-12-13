import { useEffect, type ReactNode } from "react";
import { site } from "@/app/site";
import type { AdminSession } from "../api";
import { adminCopy } from "../copy";
import { useAdminSession } from "../hooks";
import { SetupClosedNotice, SetupForm, SignInForm } from "./admin-access";
import { PanelError, PanelLoading } from "./panel-states";

function AccessFrame({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-muted/40 px-4 py-12">
      <div className="w-full max-w-md">{children}</div>
    </main>
  );
}

const ACCESS_SCREENS: Record<Exclude<AdminSession["status"], "signed-in">, () => ReactNode> = {
  "setup-unavailable": () => <SetupClosedNotice />,
  "setup-required": () => <SetupForm />,
  "signed-out": () => <SignInForm />,
};

export function AdminGate({ children }: { children: ReactNode }) {
  const copy = adminCopy[site.locale];
  const session = useAdminSession();

  useEffect(() => {
    document.documentElement.lang = site.locale;
    document.title = [copy.panel, site.name].filter(Boolean).join(" · ");
  }, [copy.panel]);

  if (session.isPending) {
    return (
      <AccessFrame>
        <PanelLoading label={copy.opening} />
      </AccessFrame>
    );
  }
  if (session.isError) {
    return (
      <AccessFrame>
        <PanelError error={session.error} onRetry={() => void session.refetch()} />
      </AccessFrame>
    );
  }
  const { status } = session.data;
  if (status === "signed-in") return children;
  return <AccessFrame>{ACCESS_SCREENS[status]()}</AccessFrame>;
}
