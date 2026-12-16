import { useEffect, useState } from "react";

/**
 * Whether an element has come within `margin` of the viewport; once it has, it stays true. Give the
 * returned ref to the element. Where there is no IntersectionObserver it is true at once, so nothing is
 * ever left unasked.
 */
export function useNearViewport<T extends Element>(margin = "300px"): [(node: T | null) => void, boolean] {
  const [node, setNode] = useState<T | null>(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (near || !node) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setNear(true);
    }, { rootMargin: margin });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, near, margin]);
  return [setNode, near];
}
