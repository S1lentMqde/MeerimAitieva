import type { Metadata } from "next";
import Link from "next/link";
import { Pill } from "@/components/admin/badges";
import { CourseForm } from "@/components/admin/course-form";
import { AdminCard, AdminPageHeader } from "@/components/admin/page-header";
import { buttonVariants } from "@/components/ui/button";
import { getAdminCourses } from "@/features/admin/queries";
import { adminHref } from "@/lib/admin-path";
import { formatKgs } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Обучение" };

export default async function AdminCoursesPage() {
  const courses = await getAdminCourses();
  return (
    <>
      <AdminPageHeader
        title="Курсы"
        actions={<Link href={adminHref("/courses/applications")} className={cn(buttonVariants({ variant: "gold", size: "lg" }))}>Заявки на обучение</Link>}
      />
      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <div className="space-y-3">
          {courses.length === 0 && <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">Курсов пока нет.</p>}
          {courses.map((c) => (
            <Link key={c.id} href={adminHref(`/courses/${c.id}`)} className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 hover:border-gold/50">
              <span>
                <span className="block font-display text-xl">{c.title}</span>
                <span className="text-sm text-muted-foreground">{c.price_kgs !== null ? formatKgs(c.price_kgs) : "цена не задана"}{c.duration_text ? ` · ${c.duration_text}` : ""}</span>
              </span>
              {c.is_active ? <Pill tone="success">Открыт</Pill> : <Pill tone="neutral">Скрыт</Pill>}
            </Link>
          ))}
        </div>
        <AdminCard title="Новый курс">
          <CourseForm />
        </AdminCard>
      </div>
    </>
  );
}
