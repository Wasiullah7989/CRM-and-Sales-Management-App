import { LeadForm } from "../../../../components/leads/lead-form";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <LeadForm leadId={id} />;
}
