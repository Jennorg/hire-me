'use client';

import React from 'react';
import Link from 'next/link';
import { Users, Briefcase, GitBranch, BarChart3, PieChart, LogOut, Settings, User } from 'lucide-react';
import { 
  Avatar, 
  AvatarFallback, 
  AvatarImage 
} from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Toaster } from "@/components/ui/toaster";
import { useAuth } from '@/components/providers/AuthProvider';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { recruiter, signOut } = useAuth();

  const getInitials = (name?: string) => {
    if (!name) return 'US';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].substring(0, 2).toUpperCase();
  };

  const navItems = [
    { name: 'Candidatos', href: '/candidates', icon: Users },
    { name: 'Vacantes', href: '/jobs', icon: Briefcase },
    { name: 'Comparativa', href: '/comparison', icon: BarChart3 },
    { name: 'Métricas', href: '/metrics', icon: PieChart },
    { name: 'Workflows', href: '/workflows', icon: GitBranch },
  ];

  return (
    <div className="flex min-h-screen bg-zinc-50 dark:bg-zinc-950 flex-col">
      {/* Header / Navbar */}
      <header className="h-16 border-b bg-white dark:bg-zinc-900 dark:border-zinc-800 flex items-center justify-between px-8 sticky top-0 z-50">
        <div className="flex items-center gap-8">
          <Link href="/" className="text-xl font-bold text-primary mr-4">
            Hire-me
          </Link>
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => (
              <Link
                key={item.name}
                href={item.href}
                className="flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <item.icon className="w-4 h-4" />
                {item.name}
              </Link>
            ))}
          </nav>
        </div>
        
        <div className="flex items-center gap-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Avatar className="h-9 w-9 cursor-pointer hover:opacity-80 transition-opacity">
                <AvatarImage src="" alt="User" />
                <AvatarFallback className="bg-primary/10 text-primary font-bold">
                  {getInitials(recruiter?.full_name)}
                </AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none text-zinc-900 dark:text-zinc-50">
                    {recruiter?.full_name || 'Cargando...'}
                  </p>
                  <p className="text-xs leading-none text-muted-foreground truncate">
                    {recruiter?.email || ''}
                  </p>
                  {recruiter?.company_name && (
                    <p className="text-[10px] font-semibold text-primary leading-none pt-1">
                      {recruiter.company_name}
                    </p>
                  )}
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2">
                <User className="w-4 h-4" />
                <span>Perfil</span>
              </DropdownMenuItem>
              <DropdownMenuItem className="gap-2">
                <Settings className="w-4 h-4" />
                <span>Configuración</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem 
                onClick={() => signOut()}
                className="gap-2 text-destructive focus:text-destructive cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Cerrar Sesión</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Main Content */}
      <main className="p-8 flex-1 overflow-auto">
        <div className="max-w-7xl mx-auto">
          {children}
        </div>
      </main>
      
      <Toaster />
    </div>
  );
}
