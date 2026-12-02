import type { Metadata } from "next";
import { ContactsSection } from "@/components/sections/contacts-section";
import { getSiteSettings } from "@/features/content/queries";

export const metadata: Metadata = {
  title: "Контакты",
  description: "Адрес, телефон, WhatsApp, Instagram и время работы студии Мээрим Айтиева.",
  alternates: { canonical: "/contacts" },
};

export default async function ContactsPage() {
  const settings = await getSiteSettings();
  return (
    <section className="container-page py-16 sm:py-24">
      <ContactsSection settings={settings} headingAs="h1" />
    </section>
  );
}
