"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  PenLine,
  History,
  LayoutDashboard,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/log", label: "Log", icon: PenLine },
  { href: "/history", label: "History", icon: History },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Navigation() {
  const pathname = usePathname();

  return (
    <>
      {/* Mobile bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden border-t border-[#27272a] bg-[#18181b]/95 backdrop-blur-md">
        <div className="flex items-center justify-around h-16">
          {navItems.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 w-full h-full text-xs transition-colors",
                  isActive
                    ? "text-[#3b82f6]"
                    : "text-[#a1a1aa] hover:text-[#fafafa]"
                )}
              >
                <item.icon
                  className={cn("h-5 w-5", isActive && "text-[#3b82f6]")}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Desktop sidebar nav */}
      <nav className="hidden md:flex fixed left-0 top-0 bottom-0 z-50 flex-col border-r border-[#27272a] bg-[#18181b]/95 backdrop-blur-md w-16 lg:w-56 transition-all duration-200 group hover:w-56">
        <div className="flex items-center h-16 px-4 border-b border-[#27272a]">
          <span className="text-lg font-bold text-[#3b82f6] hidden group-hover:block lg:block truncate">
            Fitness Tracker
          </span>
          <span className="text-lg font-bold text-[#3b82f6] block group-hover:hidden lg:hidden">
            FT
          </span>
        </div>

        <div className="flex flex-col gap-1 p-2 flex-1">
          {navItems.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-[#3b82f6]/10 text-[#3b82f6]"
                    : "text-[#a1a1aa] hover:bg-[#27272a] hover:text-[#fafafa]"
                )}
              >
                <item.icon className="h-5 w-5 shrink-0" />
                <span className="hidden group-hover:inline lg:inline truncate">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
