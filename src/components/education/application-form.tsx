"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { FieldError } from "@/components/common/field-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { submitCourseApplication } from "@/features/courses/actions";
import {
  courseApplicationSchema,
  type CourseApplicationInput,
  type CourseApplicationValues,
} from "@/features/courses/schemas";

export function ApplicationForm({
  courses,
  defaultCourseId,
}: {
  courses: { id: string; title: string }[];
  defaultCourseId?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState(false);
  const form = useForm<CourseApplicationInput, unknown, CourseApplicationValues>({
    resolver: zodResolver(courseApplicationSchema),
    defaultValues: {
      courseId: defaultCourseId ?? courses[0]?.id ?? "",
      name: "",
      phone: "+996 ",
      comment: "",
      consent: false,
      website: "",
    },
  });
  const { errors } = form.formState;

  if (courses.length === 0) {
    return <p className="text-muted-foreground">Набор на курсы скоро откроется.</p>;
  }

  if (done) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-xl border border-success/30 bg-success/5 p-8 text-center" role="status">
        <CheckCircle2 className="size-10 text-success" />
        <p className="font-display text-2xl">Заявка отправлена</p>
        <p className="text-sm text-muted-foreground">Мы свяжемся с вами по указанному номеру в ближайшее время.</p>
        <Button variant="ghost" onClick={() => { form.reset(); setDone(false); }}>
          Отправить ещё одну заявку
        </Button>
      </div>
    );
  }

  const onSubmit = (values: CourseApplicationValues) =>
    startTransition(async () => {
      const res = await submitCourseApplication(values);
      if (res.ok) {
        toast.success(res.message ?? "Заявка отправлена");
        setDone(true);
      } else {
        toast.error(res.error);
      }
    });

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="courseId">Курс</Label>
        <NativeSelect id="courseId" className="h-12 text-base" {...form.register("courseId")}>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </NativeSelect>
        <FieldError id="course-error" message={errors.courseId?.message} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="app-name">Имя</Label>
          <Input id="app-name" autoComplete="name" className="h-12 text-base" aria-invalid={Boolean(errors.name)} {...form.register("name")} />
          <FieldError id="app-name-error" message={errors.name?.message} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="app-phone">Телефон</Label>
          <Input id="app-phone" type="tel" inputMode="tel" autoComplete="tel" className="h-12 text-base" aria-invalid={Boolean(errors.phone)} {...form.register("phone")} />
          <FieldError id="app-phone-error" message={errors.phone?.message} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="app-comment">
          Комментарий <span className="text-muted-foreground">(необязательно)</span>
        </Label>
        <Textarea id="app-comment" rows={3} className="text-base" {...form.register("comment")} />
        <FieldError id="app-comment-error" message={errors.comment?.message} />
      </div>
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] size-px opacity-0" {...form.register("website")} />
      <div className="space-y-2">
        <label className="flex items-start gap-3 text-sm text-muted-foreground">
          <input type="checkbox" className="mt-0.5 size-4 accent-[#c9a45c]" {...form.register("consent")} />
          <span>
            Согласен(на) на обработку персональных данных согласно{" "}
            <Link href="/privacy-policy" target="_blank" className="text-gold hover:underline">
              политике конфиденциальности
            </Link>
            .
          </span>
        </label>
        <FieldError id="app-consent-error" message={errors.consent?.message} />
      </div>
      <Button type="submit" variant="gold" size="xl" disabled={pending} className="w-full sm:w-auto">
        {pending && <Loader2 className="size-4 animate-spin" />}Записаться на обучение
      </Button>
    </form>
  );
}
