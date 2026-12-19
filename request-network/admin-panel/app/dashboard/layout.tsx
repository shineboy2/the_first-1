"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/stores/auth-store";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard,
  Users,
  LogOut,
  Menu,
  Moon,
  Sun,
  FileText,
  Database,
} from "lucide-react";
import { useTheme } from "next-themes";

interface NavItem {
  name: string;
  href: string;
  icon: any;
  adminOnly?: boolean;
}

const navigation: NavItem[] = [
  {
    name: "داشبورد",
    href: "/dashboard",
    icon: LayoutDashboard,
    adminOnly: false,
  },
  {
    name: "کاربران",
    href: "/dashboard/users",
    icon: Users,
    adminOnly: true,
  },
  {
    name: "درخواست‌ها",
    href: "/dashboard/requests",
    icon: FileText,
    adminOnly: false,
  },
  {
    name: "تنظیمات همگام‌سازی",
    href: "/dashboard/settings",
    icon: FileText,
    adminOnly: true,
  },
  {
    name: "انواع درخواست (همگام‌شده)",
    href: "/dashboard/request-types",
    icon: Database,
    adminOnly: true,
  },
  {
    name: "توکن‌های دسترسی",
    href: "/dashboard/api-keys",
    icon: FileText,
    adminOnly: false,
  },
  {
    name: "مدیریت تسک‌ها",
    href: "/dashboard/workers",
    icon: Database,
    adminOnly: true,
  },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, isLoading } = useAuthStore();
  const { theme, setTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted && !isLoading && !user) {
      logout();
    }
  }, [user, isLoading, logout, mounted]);

  const isAdmin = user?.profile_type === 'admin' || user?.role === 'admin';

  // Allowed paths for non-admin users
  const isAllowedForNonAdmin = (path: string) => {
    return (
      path === "/dashboard" ||
      path === "/dashboard/requests" ||
      path.startsWith("/dashboard/requests/") ||
      path === "/dashboard/api-keys" ||
      path.startsWith("/dashboard/api-keys/")
    );
  };

  const isAccessingAdminRoute = mounted && user && !isAdmin && !isAllowedForNonAdmin(pathname);

  useEffect(() => {
    if (isAccessingAdminRoute) {
      router.replace("/dashboard");
    }
  }, [isAccessingAdminRoute, router]);

  const handleLogout = () => {
    logout();
  };

  if (!mounted) return null;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Mobile Sidebar Toggle */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-20 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3 flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setSidebarOpen(!sidebarOpen)}
        >
          <Menu className="h-5 w-5" />
        </Button>
        <span className="flex-1 font-semibold text-gray-900 dark:text-white">
          Request Admin
        </span>
      </div>

      <div className="flex h-screen flex-col lg:flex-row lg:overflow-hidden">
        {/* Sidebar */}
        <aside
          className={`${sidebarOpen ? "block" : "hidden"
            } lg:block fixed lg:relative w-64 h-screen bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 overflow-y-auto z-10 mt-14 lg:mt-0`}
        >
          <nav className="space-y-1 px-2 py-4">
            {navigation
              .filter(item => {
                if (item.adminOnly && !isAdmin) return false;
                return true;
              })
              .map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
                return (
                  <Link key={item.href} href={item.href}>
                    <Button
                      variant={isActive ? "default" : "ghost"}
                      className="w-full justify-start gap-3"
                      onClick={() => setSidebarOpen(false)}
                    >
                      <Icon className="h-5 w-5" />
                      <span>{item.name}</span>
                    </Button>
                  </Link>
                );
              })}
          </nav>

          {/* Sidebar Footer */}
          <div className="border-t border-gray-200 dark:border-gray-700 p-4 absolute bottom-0 left-0 right-0 bg-white dark:bg-gray-800">
            <div className="mb-4 space-y-2">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {user?.username}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {user?.email}
              </p>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setTheme(theme === "dark" ? "light" : "dark")
                }
                className="flex-1"
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleLogout}
                className="flex-1"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto pt-14 lg:pt-0">
          {isAccessingAdminRoute ? (
            <div className="flex h-full items-center justify-center p-8">
              <div className="text-center space-y-2">
                <p className="text-lg font-medium text-gray-900 dark:text-gray-100">
                  دسترسی غیرمجاز
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  شما به این صفحه دسترسی ندارید. در حال انتقال به داشبورد...
                </p>
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-0 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
}
