import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { ActionButton } from "@/components/admin/action-button";
import { CourseForm } from "@/components/admin/course-form";
import { AdminCard, AdminPageHeader } from "@/components/admin/page-header";
import { deleteCourseAction } from "@/features/admin/content-actions";
import { getAdminCourse } from "@/features/admin/queries";
import { adminHref } from "@/lib/admin-path";

export const metadata: Metadata = { title: "Курс" };

export default async function AdminCoursePage({ params }: PageProps<"/cp-internal/courses/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const course = await getAdminCourse(id);
  if (!course) notFound();
  return (
    <>
      <Link href={adminHref("/courses")} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> Все курсы
      </Link>
      <AdminPageHeader
        title={course.title}
        actions={
          <ActionButton
            action={deleteCourseAction.bind(null, course.id)}
            variant="destructive"
            confirm={{ title: "Удалить курс?", description: "Заявки сохранятся с названием курса.", confirmLabel: "Удалить" }}
          >
            Удалить
          </ActionButton>
        }
      />
      <AdminCard className="max-w-3xl">
        <CourseForm course={course} />
      </AdminCard>
    </>
  );
}
