import { redirect } from "next/navigation";

type PageProps = { searchParams: Promise<{ id?: string }> };

export default async function LegacyJournalPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const id = sp.id;
  redirect(id ? `/unravel?id=${encodeURIComponent(id)}` : "/unravel");
}
