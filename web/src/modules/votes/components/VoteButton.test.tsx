// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { click, json, render, settle } from "@/shared/testing/render";
import { useVotesStore } from "../lib/votes-store";
import { VoteButton } from "./VoteButton";

const copy = { up: "Upvote", remove: "Remove your vote", signIn: "Sign in to vote", failed: "Your vote did not count. Try again." };

const deferred = () => {
  let resolve!: (r: Response) => void;
  const promise = new Promise<Response>((r) => (resolve = r));
  return { promise, resolve };
};

const button = (c: HTMLElement) => c.querySelector("button")!;

afterEach(() => {
  useVotesStore.getState().clear();
  localStorage.clear();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("VoteButton", () => {
  it("counts the vote at once, then keeps what the server says", async () => {
    const reply = deferred();
    const fetch = vi.fn().mockReturnValue(reply.promise);
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(<VoteButton target="problem" id="p" votes={3} voted={false} copy={copy} loginHref="/en/login" />);

    expect(button(container).textContent).toContain("3");
    expect(button(container).getAttribute("aria-pressed")).toBe("false");
    await click(button(container));
    expect(button(container).textContent).toContain("4");
    expect(button(container).getAttribute("aria-pressed")).toBe("true");
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ target: "problem", id: "p", up: true });

    reply.resolve(json(200, { id: "p", votes: 7, voted: true }));
    await settle();
    expect(button(container).textContent).toContain("7");
    expect(button(container).getAttribute("aria-pressed")).toBe("true");
  });

  it("takes a vote back when it is pressed again", async () => {
    const fetch = vi.fn().mockResolvedValue(json(200, { id: "p", votes: 2, voted: false }));
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(<VoteButton target="answer" id="12" votes={3} voted copy={copy} loginHref="/en/login" />);
    expect(button(container).textContent).toContain(copy.remove);
    await click(button(container));
    await settle();
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ target: "answer", id: "12", up: false });
    expect(button(container).textContent).toContain("2");
    expect(button(container).getAttribute("aria-pressed")).toBe("false");
  });

  it("rolls back and says so when the vote fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    const { container } = await render(<VoteButton target="problem" id="p" votes={3} voted={false} copy={copy} loginHref="/en/login" />);
    await click(button(container));
    await settle();
    expect(button(container).textContent).toContain("3");
    expect(button(container).getAttribute("aria-pressed")).toBe("false");
    expect(container.textContent).toContain(copy.failed);
  });

  it("rolls back and links to sign-in when nobody is signed in", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(401, { error: "unauthorized", message: "" })));
    const { container } = await render(<VoteButton target="problem" id="p" votes={0} voted={false} copy={copy} loginHref="/en/login?next=%2Fen%2Fproblems" />);
    await click(button(container));
    await settle();
    expect(button(container).textContent).toContain("0");
    const link = container.querySelector("a");
    expect(link?.textContent).toBe(copy.signIn);
    expect(link?.getAttribute("href")).toBe("/en/login?next=%2Fen%2Fproblems");
  });

  it("ignores a second press while the first is on its way", async () => {
    const fetch = vi.fn().mockReturnValue(deferred().promise);
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(<VoteButton target="problem" id="p" votes={1} voted={false} copy={copy} loginHref="/en/login" />);
    await click(button(container));
    await click(button(container));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(button(container).textContent).toContain("2");
  });

  it("keeps every button for the same problem in step, and remembers the vote across a reload", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, { id: "p1", votes: 4, voted: true })));
    const { container } = await render(
      <>
        <VoteButton target="problem" id="p1" votes={3} voted={false} copy={copy} loginHref="/en/login" />
        <VoteButton target="problem" id="p1" votes={3} voted={false} copy={copy} loginHref="/en/login" />
      </>,
    );
    const [first, second] = [...container.querySelectorAll("button")];
    await click(first);
    await settle();
    expect([first.textContent, second.textContent]).toEqual([`${copy.remove}4`, `${copy.remove}4`]);
    expect(second.getAttribute("aria-pressed")).toBe("true");
    expect(JSON.parse(localStorage.getItem("pol:votes") ?? "{}").state.mine.problem).toEqual(["p1"]);
  });
});
