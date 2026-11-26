
import type { ReactNode } from "react";
import Header from "./Header";

interface MainLayoutProps {
  children: ReactNode;
}

const MainLayout = ({ children }: MainLayoutProps) => {
  return (
    <div className="min-h-screen bg-[#FFFDFB] text-gray-900">
      <Header />

      <main className="mx-auto w-full max-w-[1440px] px-5 py-8 lg:px-10 lg:py-12">
        {children}
      </main>
    </div>
  );
};

export default MainLayout;
