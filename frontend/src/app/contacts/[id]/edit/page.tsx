import { ContactForm } from "../../../../components/contacts/contact-form";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ContactForm contactId={id} />;
}
