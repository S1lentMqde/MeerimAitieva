import { cn } from "@/lib/utils";

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  as: Tag = "h2",
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string | null;
  align?: "left" | "center";
  as?: "h1" | "h2";
  className?: string;
}) {
  return (
    <div className={cn("max-w-2xl space-y-4", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && (
        <div className={cn("flex items-center gap-4", align === "center" && "justify-center")}>
          <span className="gold-rule shrink-0" />
          <p className="eyebrow">{eyebrow}</p>
          {align === "center" && <span className="gold-rule shrink-0" />}
        </div>
      )}
      <Tag className="font-display text-[1.85rem] leading-[1.12] text-foreground sm:text-4xl lg:text-5xl">{title}</Tag>
      {description && <p className="text-base leading-relaxed text-muted-foreground">{description}</p>}
    </div>
  );
}
