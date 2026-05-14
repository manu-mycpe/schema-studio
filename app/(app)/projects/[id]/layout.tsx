import { NavBar } from "@/features/shared/components/NavBar";

export default async function ProjectLayout({
  params,
  children,
}: {
  params: Promise<{ id: string }>;
  children: React.ReactNode;
}) {
  const { id } = await params;
  return (
    <>
      <NavBar projectId={id} />
      {children}
    </>
  );
}
