import { Fragment, type ReactNode } from "react";
import { longDate } from "@/shared/long-date";
import { legalIdentity } from "./identity";

/** The identity text a legal page puts in place of {operator} and {law}. */
const words: Record<string, string> = { operator: legalIdentity.operator, law: legalIdentity.governingLaw };

/**
 * Text with its {name} placeholders filled: from `parts` when given (a link, say), else from the
 * legal identity. {email} is always the contact address as a mailto link.
 */
export function fill(text: string, parts: Record<string, ReactNode> = {}): ReactNode {
  return text.split(/(\{\w+\})/).map((piece, i) => {
    const name = /^\{(\w+)\}$/.exec(piece)?.[1];
    if (!name) return piece;
    if (name in parts) return <Fragment key={i}>{parts[name]}</Fragment>;
    if (name === "email") {
      return <a key={i} href={`mailto:${legalIdentity.email}`} className="underline underline-offset-4">{legalIdentity.email}</a>;
    }
    return words[name] ?? piece;
  });
}

/** The effective date as words ("14 December 2026"). */
export const formatLegalDate = longDate;
