export function StepHeader({ index, title, description }: { index: number; title: string; description?: string }) {
  return (
    <div className="mb-6 space-y-2 sm:mb-8">
      <p className="eyebrow">Шаг {index} из 6</p>
      <h2 className="font-display text-2xl leading-tight sm:text-4xl">{title}</h2>
      {description && <p className="text-muted-foreground">{description}</p>}
    </div>
  );
}
