'use client';

import React, { useState } from 'react';
import { Mail, Lock, ArrowRight, User, Briefcase, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Toaster } from '@/components/ui/toaster';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/components/providers/AuthProvider';

export default function LoginPage() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const { loading: authLoading } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast({
        title: "Campos incompletos",
        description: "Por favor ingresa tu correo y contraseña.",
        variant: "destructive",
      });
      return;
    }

    if (isSignUp && (!fullName || !companyName)) {
      toast({
        title: "Campos incompletos",
        description: "Por favor ingresa tu nombre completo y empresa.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              company_name: companyName,
            },
          },
        });

        if (error) throw error;

        toast({
          title: "Registro exitoso",
          description: data.user?.identities?.length === 0
            ? "El correo ya está registrado. Intenta iniciar sesión."
            : "Tu cuenta ha sido creada con éxito. Redireccionando...",
        });

        if (data.user?.identities?.length !== 0) {
          // Attempt automatic login or let them type it.
          // Supabase signUp often logs in automatically if email verification is off.
          // If not, we switch to login tab
          setIsSignUp(false);
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;

        toast({
          title: "Sesión iniciada",
          description: "Bienvenido de vuelta.",
        });
      }
    } catch (err: any) {
      toast({
        title: "Error de autenticación",
        description: err.message || "Ocurrió un error inesperado.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950 p-6">
      <div className="w-full max-w-[420px] space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-black tracking-tighter text-primary">Hire-me</h1>
          <p className="text-zinc-500 text-sm font-medium">Plataforma ATS Inteligente para Equipos de Talento</p>
        </div>

        <Card className="rounded-3xl shadow-xl shadow-zinc-200/50 dark:shadow-none border-none bg-white dark:bg-zinc-900">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-2xl font-bold">
              {isSignUp ? "Crear una cuenta" : "Bienvenido"}
            </CardTitle>
            <CardDescription>
              {isSignUp 
                ? "Regístrate para comenzar a gestionar candidatos con IA" 
                : "Ingresa tus credenciales para acceder a la plataforma"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-4">
                {isSignUp && (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="fullName" className="font-black uppercase tracking-widest text-[9px] text-zinc-400 ml-1">
                        Nombre Completo
                      </Label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                        <Input 
                          id="fullName"
                          type="text" 
                          placeholder="Juan Pérez"
                          className="pl-10 h-11 rounded-xl border-zinc-200 dark:border-zinc-800"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          disabled={isLoading}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="companyName" className="font-black uppercase tracking-widest text-[9px] text-zinc-400 ml-1">
                        Nombre de Empresa
                      </Label>
                      <div className="relative">
                        <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                        <Input 
                          id="companyName"
                          type="text" 
                          placeholder="Mi Empresa S.A."
                          className="pl-10 h-11 rounded-xl border-zinc-200 dark:border-zinc-800"
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          disabled={isLoading}
                        />
                      </div>
                    </div>
                  </>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="email" className="font-black uppercase tracking-widest text-[9px] text-zinc-400 ml-1">
                    Email
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                    <Input 
                      id="email"
                      type="email" 
                      placeholder="reclutador@empresa.com"
                      className="pl-10 h-11 rounded-xl border-zinc-200 dark:border-zinc-800"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password" className="font-black uppercase tracking-widest text-[9px] text-zinc-400 ml-1">
                    Contraseña
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                    <Input 
                      id="password"
                      type="password" 
                      placeholder="••••••••"
                      className="pl-10 h-11 rounded-xl border-zinc-200 dark:border-zinc-800"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                </div>
              </div>

              {!isSignUp && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <input type="checkbox" id="remember" className="w-4 h-4 rounded border-zinc-300 text-primary focus:ring-primary" />
                    <label htmlFor="remember" className="text-xs font-medium text-zinc-500 cursor-pointer">Recordarme</label>
                  </div>
                  <a href="#" className="text-xs font-bold text-primary hover:underline">¿Olvidaste tu contraseña?</a>
                </div>
              )}

              <Button 
                type="submit"
                className="w-full h-11 rounded-xl font-bold group"
                disabled={isLoading}
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : null}
                {isSignUp ? "Crear Cuenta" : "Iniciar Sesión"}
                {!isLoading && <ArrowRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-zinc-500">
          {isSignUp ? (
            <>
              ¿Ya tienes una cuenta?{" "}
              <button 
                onClick={() => setIsSignUp(false)} 
                className="font-bold text-zinc-900 dark:text-zinc-100 hover:underline"
              >
                Inicia Sesión
              </button>
            </>
          ) : (
            <>
              ¿No tienes cuenta?{" "}
              <button 
                onClick={() => setIsSignUp(true)} 
                className="font-bold text-zinc-900 dark:text-zinc-100 hover:underline"
              >
                Regístrate gratis
              </button>
            </>
          )}
        </p>
      </div>
      <Toaster />
    </div>
  );
}
