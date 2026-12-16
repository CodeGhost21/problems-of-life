import { useEffect, useState, type RefObject } from "react";

/**
 * True once the element is within `margin` of the screen, and true from then on: a part below the
 * fold asks for its data only then. Without IntersectionObserver (old browsers, tests) it is true at
 * once, so nothing is left unloaded.
 */
export function useNearViewport(ref: RefObject<Element | null>, margin = "400px"): boolean {
  const [near, setNear] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const element = ref.current;
    if (near || !element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: margin },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, margin, near]);
  return near;
}
