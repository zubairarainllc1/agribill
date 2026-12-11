'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FileText, PlusCircle, MoreHorizontal, Loader2, AlertTriangle, Eye, Printer, Trash2, Pencil } from 'lucide-react';
import Link from 'next/link';
import { useCollection, useFirestore, useMemoFirebase, deleteDocumentNonBlocking } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { format } from 'date-fns';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useState } from 'react';

export default function ViewInvoicesPage() {
  const firestore = useFirestore();
  const [invoiceToDelete, setInvoiceToDelete] = useState<string | null>(null);

  const invoicesQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return collection(firestore, 'users', 'shared-user', 'invoices');
  }, [firestore]);

  const { data: invoices, isLoading, error } = useCollection<any>(invoicesQuery);

  const handleDelete = () => {
    if (!firestore || !invoiceToDelete) return;
    const itemDocRef = doc(firestore, 'users', 'shared-user', 'invoices', invoiceToDelete);
    deleteDocumentNonBlocking(itemDocRef);
    // Also delete subcollection of invoiceItems if any - this is a more advanced operation.
    // For now, we just delete the invoice doc.
    setInvoiceToDelete(null);
  };

  return (
    <>
      <AlertDialog open={!!invoiceToDelete} onOpenChange={(open) => !open && setInvoiceToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete this invoice.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
              Yes, delete invoice
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Saved Invoices</h1>
            <p className="text-muted-foreground">View, manage, and print your saved invoices.</p>
          </div>
          <Button asChild>
            <Link href="/invoices/new">
              <PlusCircle className="mr-2 h-4 w-4" />
              Generate New Invoice
            </Link>
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>All Invoices ({invoices?.length ?? 0})</CardTitle>
             <CardDescription>Browse and manage all of your past invoices.</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading && (
              <div className="text-center py-16">
                <Loader2 className="mx-auto h-12 w-12 animate-spin text-primary" />
                <p className="mt-4 text-muted-foreground">Loading invoices...</p>
              </div>
            )}
            {!isLoading && error && (
              <div className="text-center py-16 text-destructive">
                <AlertTriangle className="mx-auto h-12 w-12" />
                <h3 className="mt-4 text-lg font-semibold">Error loading invoices</h3>
                <p className="mt-1 text-sm">{error.message}</p>
              </div>
            )}
            {!isLoading && !error && invoices && invoices.length > 0 ? (
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {invoices.map((invoice) => (
                  <li key={invoice.id}>
                    <Card className="hover:shadow-lg transition-shadow duration-300">
                        <CardHeader>
                            <div className="flex justify-between items-start">
                                <div>
                                    <CardTitle className="text-lg">{invoice.invoiceNumber}</CardTitle>
                                    <CardDescription>{invoice.customer?.customerName || 'N/A'}</CardDescription>
                                </div>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 -mt-2 -mr-2">
                                            <MoreHorizontal className="h-4 w-4" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <DropdownMenuItem asChild>
                                            <Link href={`/invoices/${invoice.id}`}><Eye className="mr-2"/>View/Print</Link>
                                        </DropdownMenuItem>
                                         <DropdownMenuItem asChild>
                                            <Link href={`/invoices/edit/${invoice.id}`}><Pencil className="mr-2"/>Edit</Link>
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => setInvoiceToDelete(invoice.id)} className="text-destructive focus:text-destructive">
                                            <Trash2 className="mr-2"/>Delete
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="flex justify-between text-sm text-muted-foreground">
                                <span>Date</span>
                                <span>{format(new Date(invoice.invoiceDate), 'dd MMM yyyy')}</span>
                            </div>
                             <div className="flex justify-between text-sm text-muted-foreground mt-2">
                                <span>Amount</span>
                                <span className="font-semibold text-foreground">
                                    Rs {invoice.netTotal?.toLocaleString('en-IN') ?? '0.00'}
                                </span>
                            </div>
                        </CardContent>
                    </Card>
                  </li>
                ))}
              </ul>
            ) : !isLoading && (
              <div className="text-center py-16">
                <FileText className="mx-auto h-12 w-12 text-muted-foreground" />
                <h3 className="mt-4 text-lg font-semibold">No Invoices Found</h3>
                <p className="mt-1 text-sm text-muted-foreground">You haven't generated any invoices yet.</p>
                <div className="mt-6">
                  <Button asChild>
                    <Link href="/invoices/new">
                      <PlusCircle className="mr-2 h-4 w-4" />
                      Generate Your First Invoice
                    </Link>
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
