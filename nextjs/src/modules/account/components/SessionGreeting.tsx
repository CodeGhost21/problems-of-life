"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/shared/design-system";
import { useSession } from "../lib/use-session";

/** The signed-in person's picture and handle, for the top of the dashboard. */
export function SessionGreeting({ greeting }: { greeting: string }) {
  const session = useSession();
  if (session.kind !== "signed-in") return null;
  const { user } = session;
  return (
    <div className="flex items-center gap-4">
      <Avatar className="size-12 border border-line">
        <AvatarImage src={`${user.avatarUrl}${user.avatarUrl.includes("?") ? "&" : "?"}s=96`} alt="" />
        <AvatarFallback>{user.login.slice(0, 2).toUpperCase()}</AvatarFallback>
      </Avatar>
      <div>
        {user.name && <p className="font-semibold">{user.name}</p>}
        <p className="text-muted-foreground">{greeting.replace("{login}", user.login)}</p>
      </div>
    </div>
  );
}
