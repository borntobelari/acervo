import { Casca } from "@/components/casca/Casca";
import { AcervoProvider } from "@/lib/acervo-store";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AcervoProvider>
      <Casca>{children}</Casca>
    </AcervoProvider>
  );
}
