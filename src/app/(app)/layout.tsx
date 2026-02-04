import { Navigation } from "@/components/ui/navigation";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      <Navigation />

      {/* Main content area: offset for sidebar on desktop, bottom padding on mobile */}
      <main className="pb-20 md:pb-0 md:pl-16 lg:pl-56 transition-all duration-200">
        <div className="mx-auto max-w-4xl p-4 md:p-6 lg:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
