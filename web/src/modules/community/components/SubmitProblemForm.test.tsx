// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, fakeApi, json, render, settle, type } from "@/shared/testing/render";
import { SubmitProblemForm } from "./SubmitProblemForm";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const body = "Why does a cup of tea cool faster when you blow across its surface?";

async function fill(container: HTMLElement, title: string, text: string, tags = "") {
  await type(container.querySelector("[name=title]"), title);
  await type(container.querySelector("[name=body]"), text);
  await type(container.querySelector("[name=tags]"), tags);
  await click(container.querySelector("button[type=submit]"));
  await settle();
}

describe("SubmitProblemForm", () => {
  it("sends the problem with its tags and hands back the new id", async () => {
    const onSent = vi.fn();
    const fetch = fakeApi({ "POST /api/community/problems": () => json(200, { id: "c-0123456789ab" }) });
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(<SubmitProblemForm copy={en.submit} loginHref="/en/login" onSent={onSent} />);
    await fill(container, "  Cooling tea  ", body, " physics, heat ,, physics ");
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({ title: "Cooling tea", body, tags: ["physics", "heat"] });
    expect(onSent).toHaveBeenCalledWith("c-0123456789ab");
  });

  it("checks lengths and tags before sending", async () => {
    const fetch = fakeApi({});
    vi.stubGlobal("fetch", fetch);
    const { container } = await render(<SubmitProblemForm copy={en.submit} loginHref="/en/login" onSent={vi.fn()} />);
    await fill(container, "Short", "too short", "a,b,c,d,e,f");
    expect(fetch).not.toHaveBeenCalled();
    expect(container.textContent).toContain(en.submit.errors.title);
    expect(container.textContent).toContain(en.submit.errors.body);
    expect(container.textContent).toContain(en.submit.errors.tags);
    expect(container.querySelector("[name=title]")?.getAttribute("aria-invalid")).toBe("true");
  });

  it("says when today's five are used up", async () => {
    vi.stubGlobal("fetch", fakeApi({ "POST /api/community/problems": () => json(429, { error: "rate_limited" }, { "retry-after": "3600" }) }));
    const { container } = await render(<SubmitProblemForm copy={en.submit} loginHref="/en/login" onSent={vi.fn()} />);
    await fill(container, "Cooling tea fast", body);
    expect(container.textContent).toContain(en.submit.errors.limit);
  });

  it("says when submitting is off, and links to sign-in when the session ended", async () => {
    vi.stubGlobal("fetch", fakeApi({ "POST /api/community/problems": () => json(503, { error: "not_configured" }) }));
    const off = await render(<SubmitProblemForm copy={en.submit} loginHref="/en/login" onSent={vi.fn()} />);
    await fill(off.container, "Cooling tea fast", body);
    expect(off.container.textContent).toContain(en.submit.errors.off);

    vi.stubGlobal("fetch", fakeApi({ "POST /api/community/problems": () => json(401, { error: "unauthorized" }) }));
    const signedOut = await render(<SubmitProblemForm copy={en.submit} loginHref="/en/login?next=%2Fen%2Fsubmit" onSent={vi.fn()} />);
    await fill(signedOut.container, "Cooling tea fast", body);
    expect(signedOut.container.querySelector("a[href='/en/login?next=%2Fen%2Fsubmit']")?.textContent).toBe(en.submit.signedOut);
  });
});
