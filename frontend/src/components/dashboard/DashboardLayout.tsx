'use client';

import { useState, useEffect } from 'react';
import { Sidebar, SidebarItem } from './Sidebar';
import { Topbar } from './Topbar';
import { usePathname } from '@/navigation';

interface DashboardLayoutProps {
  contentClassName?: string;
  children: React.ReactNode;
  sidebarItems: SidebarItem[];
  title: string;
}

export function DashboardLayout({ children, sidebarItems, title, contentClassName = '' }: DashboardLayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    setNavigatingTo(null);
  }, [pathname]);

  useEffect(() => {
    if (!navigatingTo) return;
    const timer = setTimeout(() => setNavigatingTo(null), 6000);
    return () => clearTimeout(timer);
  }, [navigatingTo]);

  const isNavigating = Boolean(navigatingTo && navigatingTo !== pathname);

  return (
    <div className="h-screen supports-[height:100dvh]:h-dvh print:!h-auto bg-slate-50 dark:bg-[#0E1117] print:bg-white flex print:block overflow-hidden print:overflow-visible font-sans">
      {/* Sidebar */}
      <div className="print:hidden h-full shrink-0 flex">
        <Sidebar 
          items={sidebarItems} 
          title={title}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          pendingHref={navigatingTo}
          onNavigateStart={(href) => setNavigatingTo(href)}
        />
      </div>

      {/* Main Content Area */}
      <div className="relative flex-1 flex flex-col min-w-0 overflow-hidden print:overflow-visible">
        {isNavigating && (
          <div className="print:hidden absolute top-0 left-0 right-0 h-[3px] z-50 overflow-hidden bg-[#F97316]/15">
            <div className="h-full w-1/2 bg-[#F97316] animate-pulse" />
          </div>
        )}
        <div className="print:hidden">
          <Topbar 
            pageTitle={title} 
            onMenuClick={() => setIsSidebarOpen(true)} 
          />
        </div>
        
        <main className="flex-1 overflow-y-auto print:overflow-visible">
          <div className={`${contentClassName} w-full max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 print:p-0 transition-opacity duration-100 ${isNavigating ? 'opacity-60 pointer-events-none' : 'opacity-100'}`}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
