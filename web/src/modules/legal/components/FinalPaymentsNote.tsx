import { Link } from "react-router";

export interface FinalPaymentsCopy {
  finalPayments: string;
  seeTerms: string;
}

/** "All payments are final and non-refundable. See the Terms." under a payment form. */
export function FinalPaymentsNote({ copy, termsHref, className = "text-sm" }: { copy: FinalPaymentsCopy; termsHref: string; className?: string }) {
  return (
    <p className={`${className} text-muted-foreground`}>
      {copy.finalPayments} <Link to={termsHref} className="underline underline-offset-4">{copy.seeTerms}</Link>
    </p>
  );
}
