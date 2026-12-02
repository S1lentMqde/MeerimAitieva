import Image from "next/image";
import { Label } from "@/components/ui/label";
import { storageUrl, type StorageBucket } from "@/lib/storage";

/** Поле загрузки изображения с превью текущего файла и возможностью удалить его */
export function ImageField({
  name,
  label,
  current,
  bucket,
  hint = "JPEG, PNG или WebP, до 5 МБ",
  required = false,
}: {
  name: string;
  label: string;
  current?: string | null;
  bucket?: StorageBucket;
  hint?: string;
  required?: boolean;
}) {
  const url = storageUrl(current, bucket);
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <div className="flex items-start gap-4">
        {url && (
          <div className="relative size-20 shrink-0 overflow-hidden rounded-lg border border-border bg-black">
            <Image src={url} alt="" fill sizes="80px" className="object-cover" />
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <input
            id={name}
            name={name}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required={required && !url}
            className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-sm file:text-foreground hover:file:bg-muted"
          />
          <p className="text-xs text-muted-foreground">{hint}</p>
          {url && (
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" name={`${name}_remove`} className="accent-[#c9a45c]" /> Удалить текущее изображение
            </label>
          )}
        </div>
      </div>
    </div>
  );
}
