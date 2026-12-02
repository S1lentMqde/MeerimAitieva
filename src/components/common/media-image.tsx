import Image from "next/image";
import { storageUrl, type StorageBucket } from "@/lib/storage";
import { cn } from "@/lib/utils";

type Props = {
  path: string | null | undefined;
  alt: string;
  bucket?: StorageBucket;
  sizes: string;
  className?: string;
  priority?: boolean;
  /** Текст заглушки, пока администратор не загрузил фото */
  placeholderLabel?: string;
};

/**
 * Изображение из Supabase Storage (next/image: оптимизация, lazy loading).
 * Без фото — аккуратная тёмная заглушка с монограммой, а не случайные
 * стоковые фото, выдаваемые за работы студии.
 */
export function MediaImage({ path, alt, bucket, sizes, className, priority, placeholderLabel }: Props) {
  const src = storageUrl(path, bucket);
  if (!src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          "relative flex size-full items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_30%_20%,#1d1a14,#0d0d0d_70%)]",
          className,
        )}
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="flex size-14 items-center justify-center rounded-full border border-gold/30 font-display text-xl text-gold/70">
            МА
          </span>
          {placeholderLabel && (
            <span className="px-4 text-[0.62rem] tracking-[0.28em] text-muted-foreground/70 uppercase">
              {placeholderLabel}
            </span>
          )}
        </div>
      </div>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      className={cn("object-cover", className)}
    />
  );
}
