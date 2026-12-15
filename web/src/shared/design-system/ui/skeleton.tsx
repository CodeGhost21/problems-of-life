import { cn } from "cn"

// A block that stands in for content still on its way: the muted background with a soft highlight
// sweeping across (.skeleton-shimmer in globals.css), still for anyone who asks for less motion.
// Give it the size and shape of what it stands for, so nothing moves when the content arrives.
// `inline` renders a span, for a place inside a line of text (a <p>) where a div may not go.
function Skeleton({ className, inline = false, ...props }: React.HTMLAttributes<HTMLElement> & { inline?: boolean }) {
  const Tag = inline ? "span" : "div"
  return (
    <Tag
      data-slot="skeleton"
      aria-hidden
      className={cn("skeleton-shimmer rounded-md", inline && "inline-block align-middle", className)}
      {...props}
    />
  )
}

export { Skeleton }
