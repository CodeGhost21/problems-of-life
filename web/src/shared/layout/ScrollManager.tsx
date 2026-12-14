import { useEffect, useRef } from "react";
import { useLocation } from "react-router";

/**
 * Scroll after a navigation, as the browser does for a page load: to the #hash target if there is one,
 * else to the top. A change of search params alone (a filter) leaves the scroll where it is.
 */
export function ScrollManager() {
  const { pathname, hash } = useLocation();
  const previous = useRef<{ pathname: string; hash: string } | null>(null);

  useEffect(() => {
    const last = previous.current;
    previous.current = { pathname, hash };
    if (last && last.pathname === pathname && last.hash === hash) return;
    const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null;
}
