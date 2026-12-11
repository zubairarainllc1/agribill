'use client';
import { UserNav } from './components/user-nav';
import { MainNav } from './components/main-nav';
import { useAuth, useUser } from '@/firebase';
import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { signInAnonymously } from 'firebase/auth';

function AuthGuard({ children }: { children: React.ReactNode }) {
    const { user, isUserLoading } = useUser();
    const auth = useAuth();

    useEffect(() => {
        if (!isUserLoading && !user) {
            // If no user is logged in after the initial check,
            // sign them in anonymously.
            signInAnonymously(auth).catch((error) => {
                console.error("Anonymous sign-in failed", error);
                // Optionally handle the error, e.g., show an error message
            });
        }
    }, [user, isUserLoading, auth]);

    // Show a loading indicator while checking for user or signing in.
    if (isUserLoading || !user) {
        return (
            <div className="flex h-screen w-full items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin" />
            </div>
        );
    }

    return <>{children}</>;
}


export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
        <div className="min-h-screen flex flex-col bg-muted/20">
        <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="container flex h-16 items-center justify-between">
            <MainNav />
            <UserNav />
            </div>
        </header>
        <main className="flex-1 container py-8">{children}</main>
        </div>
    </AuthGuard>
  );
}
