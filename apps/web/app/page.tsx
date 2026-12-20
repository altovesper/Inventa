import { Landing } from "@/components/landing/landing";
import { loadLandingData } from "@/lib/landing-data";

export const dynamic = "force-static";

export default async function Home() {
  const data = await loadLandingData();
  return <Landing data={data} />;
}
