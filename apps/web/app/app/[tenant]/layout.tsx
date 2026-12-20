import { TenantLayout } from "@/lib/tenant";

export default async function Layout({ children, params }: LayoutProps<"/app/[tenant]">) {
  const { tenant } = await params;
  return <TenantLayout slug={tenant}>{children}</TenantLayout>;
}
