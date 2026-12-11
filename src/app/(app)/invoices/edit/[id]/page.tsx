'use client';
import { InvoiceForm } from '../../invoice-form';
import { useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { useParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';

export default function EditInvoicePage() {
  const params = useParams();
  const invoiceId = params.id as string;
  const firestore = useFirestore();

  const invoiceDocRef = useMemoFirebase(() => {
    if (!firestore || !invoiceId) return null;
    return doc(firestore, 'users', 'shared-user', 'invoices', invoiceId);
  }, [firestore, invoiceId]);

  const { data: invoice, isLoading } = useDoc<any>(invoiceDocRef);

  if (isLoading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <Loader2 className="h-16 w-16 animate-spin text-primary" />
      </div>
    );
  }

  return <InvoiceForm existingInvoice={invoice} />;
}
