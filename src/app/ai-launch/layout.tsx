import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Set up with AI",
  robots: { index: false, follow: false },
};

const Layout = ({ children }: { children: React.ReactNode }) => children;

export default Layout;
