import { Alert, AlertDescription } from "@/shared/design-system";

/** Shown after Stripe sends the funder back with ?bounty=thanks. The pool updates once Stripe confirms. */
export function BountyThanks({ text }: { text: string }) {
  return (
    <Alert role="status" className="mt-6 max-w-prose rounded-none border-0 border-s-4 border-proved bg-proved-soft p-4">
      <AlertDescription className="text-ink">{text}</AlertDescription>
    </Alert>
  );
}
