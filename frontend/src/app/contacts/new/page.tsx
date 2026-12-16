import { ContactForm } from "../../../components/contacts/contact-form";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ companyId?: string | string[] }>;
}) {
  const { companyId } = await searchParams;
  return (
    <ContactForm
      initialCompanyId={Array.isArray(companyId) ? companyId[0] : companyId}
    />
  );
}
