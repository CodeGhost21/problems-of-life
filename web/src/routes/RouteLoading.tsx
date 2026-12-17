import { Skeleton } from "@/shared/design-system";

/**
 * The first paint while the page's code and the root layout load (react-router's HydrateFallback).
 * It holds the reading column's place, so the page does not jump when it arrives. It has no words:
 * the shape is enough, and the real page sets the language.
 */
export default function RouteLoading() {
  return (
    <div aria-busy="true" className="mx-auto max-w-3xl px-5 pt-16 sm:px-8">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="mt-6 h-4 w-full" />
      <Skeleton className="mt-3 h-4 w-5/6" />
    </div>
  );
}
