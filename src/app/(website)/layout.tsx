import SmoothScroll from "@/components/layout/SmoothScroll";

/**
 * Every guest page (not /admin or /login): smooth scrolling, which lasts from page to page because a layout stays
 * mounted while the guest follows links. Renders nothing of its own.
 */
export default function WebsiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SmoothScroll />
      {children}
    </>
  );
}
