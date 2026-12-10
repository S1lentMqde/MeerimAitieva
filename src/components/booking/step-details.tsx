"use client";

import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StepHeader } from "@/components/booking/step-header";
import { contactFormSchema, type ContactFormInput, type ContactFormValues } from "@/features/booking/schemas";
import { formatKgPhone } from "@/lib/phone";
import { FieldError } from "@/components/common/field-error";

export function StepDetails({
  defaultValues,
  onSubmit,
}: {
  defaultValues: ContactFormValues | null;
  onSubmit: (values: ContactFormValues) => void;
}) {
  const form = useForm<ContactFormInput, unknown, ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      name: defaultValues?.name ?? "",
      phone: defaultValues?.phone ? formatKgPhone(defaultValues.phone) : "+996 ",
      comment: defaultValues?.comment ?? "",
      consent: defaultValues?.consent ?? false,
    },
  });
  const { errors } = form.formState;

  return (
    <>
      <StepHeader index={5} title="Ваши контактные данные" description="По этому номеру администратор свяжется с вами при необходимости." />
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="max-w-lg space-y-6">
        <div className="space-y-2">
          <Label htmlFor="name">Имя</Label>
          <Input
            id="name"
            autoComplete="name"
            className="h-12 text-base"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "name-error" : undefined}
            {...form.register("name")}
          />
          <FieldError id="name-error" message={errors.name?.message} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Телефон</Label>
          <Input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+996 700 123 456"
            className="h-12 text-base"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "phone-error" : undefined}
            {...form.register("phone")}
          />
          <FieldError id="phone-error" message={errors.phone?.message} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="comment">
            Комментарий <span className="text-muted-foreground">(необязательно)</span>
          </Label>
          <Textarea id="comment" rows={3} className="text-base" {...form.register("comment")} />
          <FieldError id="comment-error" message={errors.comment?.message} />
        </div>
        <div className="space-y-2">
          <label className="flex items-start gap-3 text-sm text-muted-foreground">
            <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[#c9a45c]" {...form.register("consent")} />
            <span>
              Я согласен(на) на обработку персональных данных в соответствии с{" "}
              <Link href="/privacy-policy" target="_blank" className="text-gold underline-offset-4 hover:underline">
                политикой конфиденциальности
              </Link>{" "}
              и принимаю{" "}
              <Link href="/terms" target="_blank" className="text-gold underline-offset-4 hover:underline">
                условия записи
              </Link>
              .
            </span>
          </label>
          <FieldError id="consent-error" message={errors.consent?.message} />
        </div>
        <Button type="submit" variant="gold" size="xl" className="w-full sm:w-auto">
          Продолжить
        </Button>
      </form>
    </>
  );
}
