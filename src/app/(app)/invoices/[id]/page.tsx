'use client';

import { useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { useParams } from 'next/navigation';
import { AlertTriangle, ArrowLeft, Loader2, Pencil, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { useReactToPrint } from 'react-to-print';
import { useRef, useState, useEffect } from 'react';
import { format } from 'date-fns';
import Image from 'next/image';

export default function InvoicePreviewPage() {
  const params = useParams();
  const firestore = useFirestore();
  const invoiceId = params.id as string;
  const printRef = useRef<HTMLDivElement>(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
  });

  const isPreview = invoiceId === 'preview';

  const [previewInvoice, setPreviewInvoice] = useState<any>(null);
  const [isClientLoading, setClientLoading] = useState(isPreview);

  const invoiceDocRef = useMemoFirebase(() => {
    if (isPreview || !firestore || !invoiceId) return null;
    return doc(firestore, 'users', 'shared-user', 'invoices', invoiceId);
  }, [firestore, invoiceId, isPreview]);
  const { data: savedInvoice, isLoading: isDbLoading, error: dbError } = useDoc<any>(invoiceDocRef);

  const companyInfoDocRef = useMemoFirebase(() => {
    if (!firestore) return null;
    if (isPreview && previewInvoice?.companyInfo) return null;
    if (!isPreview && savedInvoice?.companyInfo) return null;
    return doc(firestore, 'companyInfo', 'main');
  }, [firestore, isPreview, previewInvoice, savedInvoice]);
  const { data: centralCompanyInfo, isLoading: isCompanyInfoLoading } = useDoc<any>(companyInfoDocRef);

  useEffect(() => {
    if (isPreview) {
      try {
        const dataString = sessionStorage.getItem('invoice-preview');
        if (dataString) {
          setPreviewInvoice(JSON.parse(dataString));
        }
      } catch (e) {
        console.error("Failed to parse invoice preview data from sessionStorage", e);
      } finally {
        setClientLoading(false);
      }
    }
  }, [isPreview]);
  
  const invoice = isPreview ? previewInvoice : savedInvoice;
  const isLoading = isPreview ? isClientLoading : (isDbLoading || isCompanyInfoLoading);
  const error = isPreview ? null : dbError;

  const companyInfoToDisplay = invoice?.companyInfo || centralCompanyInfo;
  
  if (isLoading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <Loader2 className="h-16 w-16 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-16 text-destructive">
        <AlertTriangle className="mx-auto h-12 w-12" />
        <h3 className="mt-4 text-lg font-semibold">Error loading invoice</h3>
        <p className="mt-1 text-sm">{error.message}</p>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="text-center py-16">
        <h3 className="mt-4 text-lg font-semibold">Invoice not found</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {isPreview 
            ? "No preview data was found. Please generate a preview from the invoice form." 
            : "The requested invoice does not exist."}
        </p>
        {!isPreview && (
            <Button asChild variant="outline" className="mt-4">
                <Link href="/invoices"><ArrowLeft className="mr-2 h-4 w-4"/>Back to Invoices</Link>
            </Button>
        )}
      </div>
    );
  }
  
  const grandTotal = (invoice.netTotal || 0) + ((invoice.netTotal || 0) * ((invoice.salesTax || 0)/100)) + ((invoice.netTotal || 0) * ((invoice.advanceIncomeTax || 0)/100)) - (invoice.specialDiscount || 0);

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6 bg-background">
        <div className="flex items-center justify-between mb-6 print:hidden">
            {!isPreview ? (
                <Button variant="outline" size="sm" asChild>
                <Link href="/invoices">
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back to Invoices
                </Link>
                </Button>
            ) : <div />}
            <div className="flex items-center gap-2">
                 {!isPreview && invoice.id && (
                     <Button variant="secondary" size="sm" asChild>
                        <Link href={`/invoices/edit/${invoice.id}`}>
                        <Pencil className="mr-2 h-4 w-4" />
                        Edit
                        </Link>
                    </Button>
                 )}
                <Button size="sm" onClick={() => handlePrint()}>
                    <Printer className="mr-2 h-4 w-4" />
                    Print / Download PDF
                </Button>
            </div>
        </div>

        <Card ref={printRef} className="print:shadow-none print:border-none print:p-8 p-4 sm:p-6">
            <CardContent className="p-0 sm:p-4 text-gray-800">
                {/* Invoice Header */}
                <header className="flex justify-between items-start pb-2">
                    <div className="flex items-center gap-3">
                        <Image 
                            src="/logo.png" 
                            alt="Logo" 
                            width={60} 
                            height={60} 
                            className="object-contain" 
                            unoptimized 
                        />
                        <div>
                            <h1 className="text-lg font-extrabold text-primary leading-tight">{companyInfoToDisplay?.companyName}</h1>
                            <p className="text-muted-foreground italic text-[10px]">{companyInfoToDisplay?.tagline}</p>
                        </div>
                    </div>
                    <div className="text-right">
                        <h2 className="text-xl font-bold uppercase tracking-wider text-primary/80">Invoice</h2>
                        <div className="mt-1 space-y-0.5 text-[10px]">
                          <p><span className="font-semibold text-muted-foreground">Invoice #:</span> {invoice.invoiceNumber}</p>
                          <p><span className="font-semibold text-muted-foreground">Date:</span> {invoice.invoiceDate ? format(new Date(invoice.invoiceDate), 'dd MMM, yyyy') : ''}</p>
                        </div>
                    </div>
                </header>

                <div className="h-1 bg-primary mb-4" />

                {/* Customer and Company Details */}
                <section className="grid grid-cols-2 gap-4 my-4 text-[10px]">
                    <div>
                        <h3 className="font-semibold text-gray-400 tracking-wide uppercase mb-2 text-[9px]">BILL TO</h3>
                        <div className="space-y-0.5">
                            <p className="font-bold text-gray-900 text-xs">{invoice.customer?.customerName}</p>
                            {invoice.customer?.customerAddress && <p className="text-gray-600 whitespace-pre-line leading-tight">{invoice.customer.customerAddress}</p>}
                            {invoice.customer?.areaCity && <p className="text-gray-600">{invoice.customer.areaCity}</p>}
                            {invoice.customer?.customerPhone && <p className="text-gray-600">Phone: {invoice.customer.customerPhone}</p>}
                            {invoice.customer?.dealerName && <p className="text-gray-600">Dealer: {invoice.customer.dealerName}</p>}
                        </div>
                    </div>
                     <div className="text-right">
                        <h3 className="font-semibold text-gray-400 tracking-wide uppercase mb-2 text-[9px]">FROM</h3>
                        <div className="space-y-0.5">
                            <p className="font-bold text-gray-900 text-xs">{companyInfoToDisplay?.companyName}</p>
                            {companyInfoToDisplay?.address && <p className="text-gray-600 whitespace-pre-line leading-tight">{companyInfoToDisplay.address}</p>}
                            {companyInfoToDisplay?.phoneNumber && <p className="text-gray-600">Tel: {companyInfoToDisplay.phoneNumber}</p>}
                            {companyInfoToDisplay?.email && <p className="text-gray-600">Email: {companyInfoToDisplay.email}</p>}
                            {companyInfoToDisplay?.gstNtnNumber && <p className="text-gray-600">GST/NTN: {companyInfoToDisplay.gstNtnNumber}</p>}
                        </div>
                    </div>
                </section>
                
                <Separator className="my-4"/>

                {/* Invoice Items Table */}
                <section>
                    <div className="relative w-full overflow-auto">
                    <table className="w-full text-[10px] text-left">
                        <thead className="bg-primary/5 text-primary">
                        <tr className="border-y border-primary/20">
                            <th className="p-1.5 text-center font-semibold w-6">#</th>
                            <th className="p-1.5 font-semibold">Item Name</th>
                            <th className="p-1.5 font-semibold">Packing</th>
                            <th className="p-1.5 font-semibold">Size</th>
                            <th className="p-1.5 font-semibold text-right">Qty</th>
                            <th className="p-1.5 font-semibold text-right">Unit Price</th>
                            <th className="p-1.5 font-semibold text-right">Total</th>
                            <th className="p-1.5 font-semibold text-center">Disc %</th>
                            <th className="p-1.5 font-semibold text-right">Net Amount</th>
                        </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                        {invoice.items?.map((item: any, index: number) => (
                            <tr key={index}>
                                <td className="p-1.5 text-center text-gray-500">{index + 1}</td>
                                <td className="p-1.5 font-medium text-gray-800">{item.itemName}</td>
                                <td className="p-1.5 text-gray-600">{item.packing}</td>
                                <td className="p-1.5 text-gray-600">{item.size}</td>
                                <td className="p-1.5 text-right text-gray-600">{item.quantity}</td>
                                <td className="p-1.5 text-right text-gray-600">{(item.unitPrice || 0).toFixed(2)}</td>
                                <td className="p-1.5 text-right text-gray-600">{(item.total || 0).toFixed(2)}</td>
                                <td className="p-1.5 text-center text-gray-600">{(item.discountPercentage || 0).toFixed(1)}%</td>
                                <td className="p-1.5 text-right font-semibold text-gray-800">{(item.netAmount || 0).toFixed(2)}</td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                    </div>
                </section>

                {/* Totals Section */}
                <section className="mt-8 mb-4">
                    <Separator className="my-2"/>
                    <div className="flex justify-end items-center gap-x-4 gap-y-1 flex-wrap py-1 mb-1 font-medium text-[9px]">
                        <div className="flex items-baseline gap-1.5">
                            <span className="text-muted-foreground text-[8px] uppercase tracking-wider font-bold">Gross Total:</span>
                            <span className="text-foreground">Rs {(invoice.grossTotal || 0).toFixed(2)}</span>
                        </div>
                        <span className="text-muted-foreground/30 font-light">|</span>
                        <div className="flex items-baseline gap-1.5">
                            <span className="text-muted-foreground text-[8px] uppercase tracking-wider font-bold">Discounts:</span>
                            <span className="text-foreground">- Rs {(invoice.totalDiscount || 0).toFixed(2)}</span>
                        </div>
                        <span className="text-muted-foreground/30 font-light">|</span>
                        <div className="flex items-baseline gap-1.5">
                            <span className="text-muted-foreground text-[8px] uppercase tracking-wider font-bold">Subtotal:</span>
                            <span className="text-foreground">Rs {(invoice.netTotal || 0).toFixed(2)}</span>
                        </div>
                    </div>
                    
                    <Separator className="mb-2"/>

                    <div className="flex justify-end">
                        <div className="w-full max-w-[220px] space-y-0.5 mt-0.5 text-right">
                            {(invoice.salesTax || 0) > 0 && (
                                <div className="flex justify-between items-center text-[8px]">
                                    <span className="text-muted-foreground">Sales Tax ({(invoice.salesTax || 0)}%):</span>
                                    <span className="font-medium">+ Rs {((invoice.netTotal || 0) * (invoice.salesTax / 100)).toFixed(2)}</span>
                                </div>
                            )}
                            {(invoice.advanceIncomeTax || 0) > 0 && (
                                <div className="flex justify-between items-center text-[8px]">
                                    <span className="text-muted-foreground">Adv. Income Tax ({(invoice.advanceIncomeTax || 0)}%):</span>
                                    <span className="font-medium">+ Rs {((invoice.netTotal || 0) * (invoice.advanceIncomeTax / 100)).toFixed(2)}</span>
                                </div>
                            )}
                            {(invoice.specialDiscount || 0) > 0 && (
                                <div className="flex justify-between items-center text-[8px]">
                                    <span className="text-muted-foreground">Special Discount:</span>
                                    <span className="font-medium">- Rs {(invoice.specialDiscount || 0).toFixed(2)}</span>
                                </div>
                            )}
                            
                            <div className="bg-blue-50/50 text-blue-900 border border-blue-100/50 flex justify-between p-2 rounded-md mt-2 shadow-sm">
                                <span className="font-bold text-[10px] uppercase tracking-widest">Invoice Value</span>
                                <span className="font-bold text-xs">Rs {grandTotal.toFixed(2)}</span>
                            </div>
                        </div>
                    </div>
                </section>
                
                {/* Footer */}
                <footer className="pt-4 border-t border-gray-100 text-[9px] text-gray-500 mt-auto">
                    <div className="mt-8 flex justify-between items-end">
                        <div className="text-center">
                            <div className="w-32 border-t border-gray-400 mb-1"></div>
                            <p className="text-gray-700 font-semibold">{companyInfoToDisplay?.authorizedSignatureName || 'Authorized Signature'}</p>
                        </div>
                        <p className="self-end font-bold italic text-primary text-xs">Thank you for your business!</p>
                    </div>
                </footer>
            </CardContent>
        </Card>
    </div>
  );
}
