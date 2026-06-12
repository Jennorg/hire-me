'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { Session, User } from '@supabase/supabase-js';

interface RecruiterProfile {
  id: string;
  full_name: string;
  email: string;
  company_name: string | null;
  created_at?: string;
  updated_at?: string;
}

interface AuthContextType {
  user: User | null;
  recruiter: RecruiterProfile | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  recruiter: null,
  loading: true,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [recruiter, setRecruiter] = useState<RecruiterProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  const fetchRecruiterProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('recruiters')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        console.error('Error fetching recruiter profile:', error.message);
        return null;
      }
      return data as RecruiterProfile;
    } catch (err) {
      console.error('Unexpected error fetching profile:', err);
      return null;
    }
  };

  useEffect(() => {
    let mounted = true;

    // 1. Get initial session
    const checkSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (mounted) {
          if (session?.user) {
            setUser(session.user);
            const profile = await fetchRecruiterProfile(session.user.id);
            setRecruiter(profile);
          } else {
            setUser(null);
            setRecruiter(null);
          }
        }
      } catch (err) {
        console.error('Error getting initial session:', err);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    checkSession();

    // 2. Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;

      if (session?.user) {
        setUser(session.user);
        const profile = await fetchRecruiterProfile(session.user.id);
        setRecruiter(profile);
      } else {
        setUser(null);
        setRecruiter(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // 3. Route Protection logic
  useEffect(() => {
    if (loading) return;

    const isPublicPath = pathname === '/';

    if (!user && !isPublicPath) {
      // Redirect to login if trying to access dashboard while logged out
      router.push('/');
    } else if (user && isPublicPath) {
      // Redirect to dashboard if logged in and trying to access landing page
      router.push('/candidates');
    }
  }, [user, loading, pathname, router]);

  const signOut = async () => {
    try {
      setLoading(true);
      await supabase.auth.signOut();
      router.push('/');
    } catch (err) {
      console.error('Error signing out:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, recruiter, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
