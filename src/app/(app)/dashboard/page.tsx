'use client';

import { useMemo } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import {
  ArrowRight,
  Boxes,
  FilePlus,
  FileText,
  Library,
  Package,
  PackageCheck,
  IndianRupee,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { collection } from 'firebase/firestore';

const actionCards = [
  {
    href: '/invoices/new',
    title: 'Generate Invoice',
    description: 'Create a new invoice for a customer.',
    icon: FilePlus,
  },
  {
    href: '/stock',
    title: 'Manage Stocks',
    description: 'View and update your product inventory.',
    icon: Boxes,
  },
  {
    href: '/invoices',
    title: 'View Invoices',
    description: 'Browse all previously saved invoices.',
    icon: FileText,
  },
  {
    href: '/ledger',
    title: 'Ledger',
    description: 'Check dealer accounts and balances.',
    icon: Library,
  },
];

export default function DashboardPage() {
    const firestore = useFirestore();

    const stockItemsQuery = useMemoFirebase(() => {
        if (!firestore) return null;
        // Use a hardcoded user ID for a shared data space
        return collection(firestore, 'users', 'shared-user', 'stockItems');
    }, [firestore]);

    const { data: stockItems, isLoading: isStockLoading } = useCollection<any>(stockItemsQuery);

    const stats = useMemo(() => {
        if (!stockItems) {
            return {
                totalItems: 0,
                totalQuantity: 0,
                totalValue: 0,
                needsAttention: 0,
            };
        }
        const totalValue = stockItems.reduce((acc, item) => acc + (item.quantity * item.unitPrice), 0);
        const totalQuantity = stockItems.reduce((acc, item) => acc + item.quantity, 0);
        const needsAttention = stockItems.filter(item => item.quantity < 100).length;

        return {
            totalItems: stockItems.length,
            totalQuantity,
            totalValue,
            needsAttention,
        };
    }, [stockItems]);

    const isLoading = isStockLoading;

    const statCards = [
      { title: 'Total Items', value: stats.totalItems, icon: Package, color: 'text-primary' },
      { title: 'Total Quantity', value: stats.totalQuantity, icon: PackageCheck, color: 'text-chart-2' },
      { title: 'Total Value', value: `Rs ${stats.totalValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, icon: IndianRupee, color: 'text-chart-4' },
      { title: 'Need Attention', value: stats.needsAttention, icon: AlertTriangle, color: 'text-destructive' },
    ];


  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Dashboard
        </h1>
        <p className="text-muted-foreground">
          Welcome back, here's a summary of your business.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <Card key={card.title} className="hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
              <card.icon className={`h-5 w-5 ${card.color}`} />
            </CardHeader>
            <CardContent>
              {isLoading ? (
                  <div className="h-8 flex items-center">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
              ) : (
                <div className="text-2xl font-bold">{card.value}</div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {actionCards.map((action) => (
          <Card key={action.href} className="flex flex-col hover:border-primary/50 transition-colors">
            <CardHeader className="flex-1">
              <div className="flex items-start gap-4">
                <div className="bg-primary/10 p-3 rounded-lg">
                  <action.icon className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-lg">{action.title}</CardTitle>
                  <CardDescription className="mt-1">{action.description}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardFooter>
               <Button asChild variant="secondary" className="w-full md:w-auto">
                <Link href={action.href}>
                  {action.title} <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
