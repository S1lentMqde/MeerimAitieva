import type { Metadata } from "next";
import { PageHero } from "@/components/common/page-hero";
import { getSiteSettings } from "@/features/content/queries";

export const metadata: Metadata = {
  title: "Политика конфиденциальности",
  alternates: { canonical: "/privacy-policy" },
};

/**
 * ШАБЛОН. Перед запуском текст должен проверить юрист с учётом
 * законодательства Кыргызской Республики о персональных данных.
 */
export default async function PrivacyPolicyPage() {
  const settings = await getSiteSettings();
  const studio = settings.studio_name;
  return (
    <>
      <PageHero eyebrow="Документы" title="Политика конфиденциальности" />
      <article className="container-page max-w-3xl space-y-6 py-16 leading-relaxed text-foreground/80 [&_h2]:pt-4 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:text-foreground">
        <p className="rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm text-warning">
          Шаблон документа. Требует проверки юристом перед публикацией.
        </p>
        <h2>Какие данные мы собираем</h2>
        <p>
          При онлайн-записи и подаче заявки на обучение {studio} получает имя, номер телефона и комментарий, который вы
          указываете по желанию, а также сведения о выбранной услуге, мастере, дате и времени.
        </p>
        <h2>Для чего используются данные</h2>
        <p>
          Данные используются только для оформления и подтверждения записи, связи с вами по вопросам визита или обучения
          и проверки оплаты. Мы не передаём данные третьим лицам для рекламы.
        </p>
        <h2>Хранение и защита</h2>
        <p>
          Данные хранятся в защищённой базе данных с ограниченным доступом. Доступ к ним имеют только уполномоченные
          сотрудники студии.
        </p>
        <h2>Ваши права</h2>
        <p>
          Вы можете запросить уточнение или удаление своих данных, связавшись с администратором студии
          {settings.phone ? ` по телефону ${settings.phone}` : ""}.
        </p>
      </article>
    </>
  );
}
