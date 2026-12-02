"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/errors";

type Variant = "gold" | "outline" | "destructive" | "secondary" | "ghost";

/**
 * Кнопка, вызывающая серверное действие. С confirm — сначала диалог
 * подтверждения (для необратимых операций), с withReason — поле причины.
 */
export function ActionButton({
  action,
  children,
  variant = "outline",
  size = "lg",
  confirm,
  withReason,
  className,
}: {
  action: (reason?: string) => Promise<ActionResult<unknown>>;
  children: React.ReactNode;
  variant?: Variant;
  size?: "sm" | "lg" | "default";
  confirm?: { title: string; description?: string; confirmLabel?: string };
  withReason?: { label: string; placeholder?: string };
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();

  const run = () =>
    startTransition(async () => {
      const res = await action(withReason ? reason : undefined);
      if (res.ok) {
        toast.success(res.message ?? "Готово");
        setOpen(false);
        setReason("");
      } else {
        toast.error(res.error);
      }
    });

  if (!confirm && !withReason) {
    return (
      <Button type="button" variant={variant} size={size} disabled={pending} onClick={run} className={className}>
        {pending && <Loader2 className="size-4 animate-spin" />}
        {children}
      </Button>
    );
  }

  return (
    <>
      <Button type="button" variant={variant} size={size} disabled={pending} onClick={() => setOpen(true)} className={className}>
        {children}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{confirm?.title ?? "Подтвердите действие"}</DialogTitle>
            {confirm?.description && <DialogDescription>{confirm.description}</DialogDescription>}
          </DialogHeader>
          {withReason && (
            <div className="space-y-2">
              <Label htmlFor="action-reason">{withReason.label}</Label>
              <Textarea
                id="action-reason"
                rows={3}
                maxLength={500}
                placeholder={withReason.placeholder}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Отмена
            </Button>
            <Button variant={variant === "outline" ? "gold" : variant} onClick={run} disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              {confirm?.confirmLabel ?? "Подтвердить"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
