import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type SubmitButtonProps = Omit<ComponentProps<typeof Button>, "type"> & {
  pending: boolean;
  label: string;
  pendingLabel: string;
};

export function SubmitButton({
  pending,
  label,
  pendingLabel,
  disabled,
  className,
  ...props
}: SubmitButtonProps) {
  return (
    <Button
      {...props}
      type="submit"
      disabled={pending || disabled}
      className={cn("h-10 px-4", className)}
    >
      {pending && <LoaderCircle className="animate-spin" aria-hidden />}
      {pending ? pendingLabel : label}
    </Button>
  );
}
