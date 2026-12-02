export function StepHeader({ index, title, description }: { index: number; title: string; description?: string }) {
  return (
    <div className="mb-8 space-y-2">
      <p className="eyebrow">Шаг {index} из 6</p>
      <h2 className="font-display text-4xl leading-tight">{title}</h2>
      {description && <p className="text-muted-foreground">{description}</p>}
    </div>
  );
}
