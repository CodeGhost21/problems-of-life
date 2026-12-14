// The search field of a filter bar, folded into a magnifier icon until it is wanted. It opens on a click,
// stays open while the URL holds a search, and folds away again on Escape or when left empty.
import { Search, X } from "lucide-react";
import { useRef, useState } from "react";

type SearchToggleProps = {
  /** The form field's name (`q`, `uq`): the parent form reads it on submit. */
  name: string;
  /** The search in the URL now. */
  value: string;
  label: string;
  closeLabel: string;
  placeholder: string;
};

export function SearchToggle({ name, value, label, closeLabel, placeholder }: SearchToggleProps) {
  const [opened, setOpened] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // The URL is the truth: while it holds a search the field shows it, whatever Back or Forward did.
  const open = opened || value !== "";

  if (!open) {
    return (
      <button
        type="button"
        data-search={name}
        aria-label={label}
        title={label}
        onClick={() => {
          setOpened(true);
          requestAnimationFrame(() => input.current?.focus());
        }}
        className="inline-flex size-11 items-center justify-center rounded-md border border-line bg-surface text-muted-foreground hover:text-foreground"
      >
        <Search className="size-4" aria-hidden />
      </button>
    );
  }

  const foldIfEmpty = (field: HTMLInputElement) => {
    if (field.value === "" && value === "") setOpened(false);
  };

  return (
    // One focus mark: the frame's border. The input draws no outline of its own: `outline-none!` beats
    // the site-wide :focus-visible rule in globals.css, which sits outside Tailwind's layers and would
    // otherwise add a second, offset ring around the field.
    <div className="flex min-h-11 w-64 max-w-full items-center gap-2 rounded-md border border-line bg-surface px-3 focus-within:border-litmus">
      <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <input
        ref={input}
        type="search"
        name={name}
        aria-label={label}
        defaultValue={value}
        // Re-key on the URL so the field follows Back, Forward and a cleared filter.
        key={value}
        placeholder={placeholder}
        onKeyDown={(event) => {
          if (event.key === "Escape") foldIfEmpty(event.currentTarget);
        }}
        onBlur={(event) => foldIfEmpty(event.currentTarget)}
        className="min-w-0 flex-1 appearance-none bg-transparent text-sm outline-none! placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
      />
      {value === "" && (
        <button
          type="button"
          aria-label={closeLabel}
          title={closeLabel}
          // Keep focus in the field until the click lands, so blur does not fold the frame first.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setOpened(false)}
          className="text-muted-foreground hover:text-foreground"
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}
