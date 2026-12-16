import { DealForm } from "../../../components/deals/deal-form";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ leadId?: string | string[] }>;
}) {
  const { leadId } = await searchParams;
  return (
    <DealForm
      initialLeadId={Array.isArray(leadId) ? leadId[0] : leadId}
    />
  );
}
