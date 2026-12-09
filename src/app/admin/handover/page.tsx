import HandoverVerifier from "@/components/admin/HandoverVerifier";

export default async function HandoverPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  return <HandoverVerifier initialCode={(code || "").toUpperCase()} />;
}
