'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Menu, Leaf } from 'lucide-react';
import React from 'react';

const navItems = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/stock', label: 'Manage Stock' },
  { href: '/invoices', label: 'View Invoices' },
  { href: '/ledger', label: 'Ledger' },
];

export function MainNav() {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  return (
    <div className="flex items-center gap-4">
        {/* Mobile Menu */}
        <div className="md:hidden">
            <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger asChild>
                    <Button variant="ghost" size="icon">
                    <Menu className="h-6 w-6" />
                    <span className="sr-only">Toggle Menu</span>
                    </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-64 p-0">
                    <div className="flex items-center gap-2 p-4 border-b">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                            <Leaf className="h-5 w-5" />
                        </div>
                        <span className="font-bold">AgriBill Pro</span>
                    </div>
                    <nav className="flex flex-col space-y-1 p-2">
                    {navItems.map((item) => (
                        <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className={cn(
                            'text-base font-medium p-3 rounded-md',
                            pathname.startsWith(item.href) ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted'
                        )}
                        >
                        {item.label}
                        </Link>
                    ))}
                    </nav>
                </SheetContent>
            </Sheet>
        </div>

        {/* Desktop Logo and Nav */}
        <Link href="/dashboard" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Leaf className="h-5 w-5" />
            </div>
            <span className="font-bold text-lg hidden sm:inline-block">AgriBill Pro</span>
        </Link>
        <nav className="hidden md:flex items-center space-x-6 text-sm font-medium ml-6">
            {navItems.map((item) => (
            <Link
                key={item.href}
                href={item.href}
                className={cn(
                'transition-colors hover:text-foreground/80',
                pathname.startsWith(item.href) ? 'text-foreground' : 'text-foreground/60'
                )}
            >
                {item.label}
            </Link>
            ))}
        </nav>
    </div>
  );
}
