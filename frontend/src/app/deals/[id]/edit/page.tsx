import { DealForm } from "../../../../components/deals/deal-form";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <DealForm dealId={id} />;
}
