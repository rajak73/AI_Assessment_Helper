import { MentorSidebar } from "@/components/mentor/MentorSidebar";

export default function MentorLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <MentorSidebar />
      <main className="min-w-0 flex-1 px-9 py-7 pb-16">
        <div className="mx-auto max-w-[1180px]">{children}</div>
      </main>
    </div>
  );
}
