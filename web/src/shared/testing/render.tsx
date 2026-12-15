// Test helpers for component tests that run under jsdom (`// @vitest-environment jsdom` at the top of
// the test file). Plain react-dom and act: no testing library to install.
import { act, type ReactNode } from "react";
import { vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export interface Rendered {
  container: HTMLElement;
  unmount: () => void;
}

/** Renders a node inside a memory router (so Link works) and waits for its first effects. */
export async function render(node: ReactNode, path = "/"): Promise<Rendered> {
  const container = document.createElement("div");
  document.body.appendChild(container);
  let root: Root;
  const router = createMemoryRouter([{ path: "*", element: node }], { initialEntries: [path] });
  await act(async () => {
    root = createRoot(container);
    root.render(<RouterProvider router={router} />);
  });
  return {
    container,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

/** Lets pending promises and the renders they cause settle. */
export async function settle(): Promise<void> {
  await act(async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
  });
}

export async function click(element: Element | null): Promise<void> {
  if (!element) throw new Error("nothing to click");
  await act(async () => {
    (element as HTMLElement).click();
  });
}

/** Types into an input the way React notices: the native value setter, then an input event. */
export async function type(element: Element | null, value: string): Promise<void> {
  if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) throw new Error("not a text field");
  const proto = element instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

export const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

type Handler = (init: RequestInit | undefined, variables: Record<string, unknown>) => Response | Promise<Response>;

/** A GraphQL answer: `data`, and `errors` with their codes (`[path, code]`). */
export const gql = (data: unknown, errors: [path: (string | number)[], code: string][] = []) =>
  json(200, { data, ...(errors.length ? { errors: errors.map(([path, code]) => ({ message: code, path, extensions: { code } })) } : {}) });

/**
 * A fetch that answers by "METHOD /path?query", whatever host apiUrl() put in front. A GraphQL query
 * (/api/graphql) answers by "GQL OperationName", and its handler gets the variables. Anything not
 * listed fails like a network error. Returns the mock, so a test can read the calls.
 */
export function fakeApi(handlers: Record<string, Handler>) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://site.test");
    if (url.pathname === "/api/graphql" && (init?.method ?? "GET") === "GET") {
      const name = url.searchParams.get("operationName") ?? "";
      const handler = handlers[`GQL ${name}`];
      if (!handler) throw new TypeError(`no route for GQL ${name}`);
      return handler(init, JSON.parse(url.searchParams.get("variables") ?? "{}"));
    }
    const key = `${init?.method ?? "GET"} ${url.pathname}${url.search}`;
    const handler = handlers[key];
    if (!handler) throw new TypeError(`no route for ${key}`);
    return handler(init, {});
  });
}

/** Picks an option in a native select the way React notices: set the value, then a change event. */
export async function choose(element: Element | null, value: string): Promise<void> {
  if (!(element instanceof HTMLSelectElement)) throw new Error("not a select");
  await act(async () => {
    element.value = value;
    element.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

/** A fetch that never answers, to hold a component in its loading state. */
export const neverAnswers = () => vi.fn(() => new Promise<Response>(() => {}));

/**
 * What a loading component shows: how many skeletons, the text of its screen-reader status and whether
 * that status is hidden from sight, and the text a sighted reader sees (everything outside .sr-only).
 */
export function loadingView(container: Element) {
  const status = container.querySelector('[role="status"]');
  const seen = container.cloneNode(true) as Element;
  seen.querySelectorAll(".sr-only").forEach((hidden) => hidden.remove());
  return {
    skeletons: container.querySelectorAll('[data-slot="skeleton"]').length,
    status: status?.textContent ?? null,
    statusHidden: status?.classList.contains("sr-only") ?? false,
    visibleText: seen.textContent ?? "",
  };
}
