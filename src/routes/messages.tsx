import { createFileRoute } from "@tanstack/react-router";
import { MessageSquareText, MessagesSquare } from "lucide-react";

import { PortalLayout } from "@/components/portal/PortalLayout";
import { PortalEmptyState, PortalListSkeleton } from "@/components/portal/PortalEmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ChannelBadge } from "@/components/portal/ChatDrawer";
import { usePortal } from "@/lib/portal-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/messages")({
  head: () => ({
    meta: [
      { title: "Farmer Messages | SalamaFarm Partner Agrovets" },
      {
        name: "description",
        content:
          "In-app direct messaging with farmers, with real-time alerts and automatic SMS routing for offline customers.",
      },
      { property: "og:title", content: "Farmer Messages | SalamaFarm Partner Agrovets" },
      {
        property: "og:description",
        content: "Reply to crop and livestock inquiries from your counter in real time.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MessagesPage,
});

function MessagesPage() {
  const { threads, threadsLoading, threadsReady, openChat, unreadMessages } = usePortal();

  return (
    <PortalLayout
      title="Farmer Messages"
      subtitle={`${threads.length} conversations · ${unreadMessages} unread`}
    >
      {threadsLoading && !threadsReady ? (
        <PortalListSkeleton rows={6} />
      ) : threads.length === 0 ? (
        <PortalEmptyState
          icon={MessagesSquare}
          title="No conversations yet"
          description="When farmers message your agrovet, their chats will appear here."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {threads.map((t) => {
            const last = t.lastMessage;
            return (
              <Card
                key={t.id}
                className={cn(
                  "transition-colors hover:border-primary/25",
                  t.unread > 0 && "border-primary/30 bg-primary-soft/40 ring-1 ring-primary/25",
                )}
              >
                <CardContent className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{t.farmer}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        +{t.phone} · {t.topic}
                      </p>
                    </div>
                    {t.unread > 0 && (
                      <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-destructive px-1.5 text-[10px] font-bold text-destructive-foreground">
                        {t.unread}
                      </span>
                    )}
                  </div>
                  <ChannelBadge channel={t.channel} />
                  <p className="line-clamp-2 text-sm text-muted-foreground">
                    {last
                      ? `${last.from === "store" ? "You: " : ""}${last.text}`
                      : "No messages yet"}
                  </p>
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      void openChat(t.id);
                    }}
                  >
                    <MessageSquareText className="mr-1.5 h-4 w-4" /> Open chat
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </PortalLayout>
  );
}
