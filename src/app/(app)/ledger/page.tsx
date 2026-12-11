'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { 
  BookUser, 
  Search, 
  Loader2, 
  Eye, 
  Pencil, 
  User,
  ArrowLeft,
  Calendar,
  IndianRupee,
  FileText,
  Printer,
  CheckCircle2,
  Clock,
  AlertCircle,
  Save,
  UserCheck,
  PlusCircle,
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, updateDocumentNonBlocking, addDocumentNonBlocking } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { format } from 'date-fns';
import Link from 'next/link';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { useReactToPrint } from 'react-to-print';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';

export default function LedgerPage() {
  const firestore = useFirestore();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<any | null>(null);
  const [isManualEntryOpen, setIsManualEntryOpen] = useState(false);
  
  const [dialogStatus, setDialogStatus] = useState<string>('Unpaid');
  const [dialogPaidAmount, setDialogPaidAmount] = useState<string>('0');

  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
  });

  const customersQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return collection(firestore, 'customers');
  }, [firestore]);
  const { data: customers, isLoading: isCustomersLoading } = useCollection<any>(customersQuery);

  const invoicesQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return collection(firestore, 'users', 'shared-user', 'invoices');
  }, [firestore]);
  const { data: invoices, isLoading: isInvoicesLoading } = useCollection<any>(invoicesQuery);

  const calculateFinalValue = (invoice: any) => {
    if (invoice.type === 'manual') {
        return invoice.netTotal || 0;
    }
    const netTotal = invoice.netTotal || 0;
    const salesTax = invoice.salesTax || 0;
    const advanceTax = invoice.advanceIncomeTax || 0;
    const specialDiscount = invoice.specialDiscount || 0;
    
    return netTotal + (netTotal * (salesTax / 100)) + (netTotal * (advanceTax / 100)) - specialDiscount;
  };

  useEffect(() => {
    if (editingInvoice) {
        setDialogStatus(editingInvoice.paymentStatus || 'Unpaid');
        setDialogPaidAmount(String(editingInvoice.paidAmount || 0));
    }
  }, [editingInvoice]);

  const handleStatusChange = (status: string) => {
    setDialogStatus(status);
    if (status === 'Paid' && editingInvoice) {
        setDialogPaidAmount(String(calculateFinalValue(editingInvoice)));
    }
  };

  const displayedCustomers = useMemo(() => {
    if (!customers) return [];
    if (!searchTerm) return customers;
    return customers.filter(c => 
      c.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.areaCity?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [customers, searchTerm]);

  const selectedCustomer = useMemo(() => {
    return customers?.find(c => c.id === selectedCustomerId);
  }, [customers, selectedCustomerId]);

  const customerInvoices = useMemo(() => {
    if (!invoices || !selectedCustomerId) return [];
    return invoices
      .filter(inv => inv.customer?.id === selectedCustomerId)
      .sort((a, b) => new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime());
  }, [invoices, selectedCustomerId]);

  const totals = useMemo(() => {
    const totalInvoiced = customerInvoices.reduce((acc, inv) => acc + calculateFinalValue(inv), 0);
    const totalPaid = customerInvoices.reduce((acc, inv) => acc + (inv.paidAmount || 0), 0);
    const balance = totalInvoiced - totalPaid;

    return { totalInvoiced, totalPaid, balance };
  }, [customerInvoices]);

  const handleUpdatePayment = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!firestore || !editingInvoice) return;

    const formData = new FormData(e.currentTarget);
    const updatedData = {
        paymentStatus: dialogStatus,
        paidAmount: Number(dialogPaidAmount),
        paymentDate: formData.get('paymentDate'),
        paidTo: formData.get('paidTo'),
        receivedBy: formData.get('receivedBy'),
    };

    const invoiceRef = doc(firestore, 'users', 'shared-user', 'invoices', editingInvoice.id);
    updateDocumentNonBlocking(invoiceRef, updatedData);
    setEditingInvoice(null);
  };

  const handleManualEntrySubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!firestore || !selectedCustomer) return;

    const formData = new FormData(e.currentTarget);
    const newEntry = {
        invoiceNumber: formData.get('invoiceNumber'),
        invoiceDate: formData.get('invoiceDate'),
        netTotal: Number(formData.get('netTotal')),
        paidAmount: Number(formData.get('paidAmount')),
        paymentStatus: formData.get('paymentStatus'),
        paymentDate: formData.get('paymentDate'),
        paidTo: formData.get('paidTo'),
        receivedBy: formData.get('receivedBy'),
        customer: {
            id: selectedCustomer.id,
            customerName: selectedCustomer.customerName,
            areaCity: selectedCustomer.areaCity
        },
        type: 'manual',
        createdAt: new Date().toISOString()
    };

    const invoicesCol = collection(firestore, 'users', 'shared-user', 'invoices');
    addDocumentNonBlocking(invoicesCol, newEntry);
    setIsManualEntryOpen(false);
    toast({ title: "Entry Added", description: "Manual ledger entry has been recorded." });
  };

  const isLoading = isCustomersLoading || isInvoicesLoading;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dealer Ledger</h1>
          <p className="text-muted-foreground">Manage dealer accounts, payments, and credit history.</p>
        </div>
        {selectedCustomerId && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => handlePrint()}>
              <Printer className="mr-2 h-4 w-4" /> Print Ledger
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setIsManualEntryOpen(true)}>
              <PlusCircle className="mr-2 h-4 w-4" /> Add Entry
            </Button>
            <Button variant="outline" size="sm" onClick={() => setSelectedCustomerId(null)}>
              <ArrowLeft className="mr-2 h-4 w-4" /> Back to Search
            </Button>
          </div>
        )}
      </div>

      {!selectedCustomerId ? (
        <Card>
          <CardHeader>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <CardTitle>Customer List</CardTitle>
                    <CardDescription>Select a dealer to view and manage their account.</CardDescription>
                </div>
                <div className="relative w-full md:w-72">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input 
                        placeholder="Search by name or area..." 
                        className="pl-10" 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
                <div className="flex flex-col items-center justify-center py-12 gap-4">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <p className="text-sm text-muted-foreground">Loading customer data...</p>
                </div>
            ) : displayedCustomers.length > 0 ? (
                <div className="grid gap-3">
                    {displayedCustomers.map(customer => (
                        <div 
                            key={customer.id} 
                            className="flex items-center justify-between p-4 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer group"
                            onClick={() => setSelectedCustomerId(customer.id)}
                        >
                            <div className="flex items-center gap-4">
                                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                                    <User className="h-5 w-5 text-primary" />
                                </div>
                                <div>
                                    <p className="font-bold text-base">{customer.customerName}</p>
                                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-tight">
                                        {customer.areaCity} {customer.dealerName ? `• ${customer.dealerName}` : ''}
                                    </p>
                                </div>
                            </div>
                            <Button variant="ghost" size="sm" className="font-bold text-primary">Manage Ledger</Button>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="text-center py-12 border-2 border-dashed rounded-lg">
                    <BookUser className="mx-auto h-12 w-12 text-muted-foreground opacity-20" />
                    <p className="mt-2 text-sm text-muted-foreground font-medium">No customers found.</p>
                </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6">
          <div ref={printRef} className="print:p-4 print:bg-white">
            <div className="hidden print:block mb-4">
                <div className="flex justify-between items-start border-b-2 border-primary pb-2">
                    <div>
                        <h1 className="text-xl font-bold text-primary">Account Ledger</h1>
                        <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">Statement Date: {format(new Date(), 'dd MMM, yyyy')}</p>
                    </div>
                    <div className="text-right">
                        <h2 className="text-lg font-bold">{selectedCustomer?.customerName}</h2>
                        <p className="text-xs text-muted-foreground font-medium">{selectedCustomer?.areaCity}</p>
                        {selectedCustomer?.customerPhone && <p className="text-[10px] text-muted-foreground">Tel: {selectedCustomer.customerPhone}</p>}
                    </div>
                </div>
            </div>

            <div className="grid gap-4">
                <div className="grid gap-3 md:grid-cols-3 print:grid-cols-3">
                    <Card className="bg-blue-50/50 border-blue-100 print:bg-white print:border-gray-200">
                        <CardHeader className="p-3 pb-1">
                            <CardTitle className="text-[9px] font-bold uppercase tracking-widest text-blue-600">Total Invoiced</CardTitle>
                        </CardHeader>
                        <CardContent className="p-3 pt-0">
                            <p className="text-lg font-black tracking-tight">Rs {totals.totalInvoiced.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                        </CardContent>
                    </Card>
                    <Card className="bg-green-50/50 border-green-100 print:bg-white print:border-gray-200">
                        <CardHeader className="p-3 pb-1">
                            <CardTitle className="text-[9px] font-bold uppercase tracking-widest text-green-600">Total Paid</CardTitle>
                        </CardHeader>
                        <CardContent className="p-3 pt-0">
                            <p className="text-lg font-black tracking-tight">Rs {totals.totalPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                        </CardContent>
                    </Card>
                    <Card className="bg-orange-50/50 border-orange-100 print:bg-white print:border-gray-200">
                        <CardHeader className="p-3 pb-1">
                            <CardTitle className="text-[9px] font-bold uppercase tracking-widest text-orange-600">Total Credit (Balance)</CardTitle>
                        </CardHeader>
                        <CardContent className="p-3 pt-0">
                            <p className="text-lg font-black tracking-tight text-orange-700">Rs {totals.balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                        </CardContent>
                    </Card>
                </div>

                <Card className="print:border-none print:shadow-none">
                    <CardHeader className="p-4 print:p-2">
                        <CardTitle className="text-base print:text-sm">Transaction History</CardTitle>
                        <CardDescription className="print:hidden text-xs">Update payment status and view transaction details.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-0 sm:p-4 print:p-0">
                        <div className="overflow-x-auto">
                        <Table className="print:text-[10px]">
                            <TableHeader>
                                <TableRow className="bg-muted/30 border-y border-gray-100">
                                    <TableHead className="h-8 px-2 text-[10px] font-bold text-foreground">Date</TableHead>
                                    <TableHead className="h-8 px-2 text-[10px] font-bold text-foreground">Invoice #</TableHead>
                                    <TableHead className="h-8 px-2 text-right text-[10px] font-bold text-foreground">Invoiced (Rs)</TableHead>
                                    <TableHead className="h-8 px-2 text-right text-[10px] font-bold text-foreground">Paid (Rs)</TableHead>
                                    <TableHead className="h-8 px-2 text-center text-[10px] font-bold text-foreground">Status</TableHead>
                                    <TableHead className="h-8 px-2 text-[10px] font-bold text-foreground">Summary</TableHead>
                                    <TableHead className="h-8 px-2 text-right w-[100px] text-[10px] font-bold text-foreground print:hidden">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {customerInvoices.length > 0 ? (
                                    customerInvoices.map((invoice) => (
                                        <TableRow key={invoice.id} className="hover:bg-muted/20 border-b border-gray-50 print:border-gray-100">
                                            <TableCell className="p-2 print:py-1 print:px-2 text-[11px]">
                                                {invoice.invoiceDate ? format(new Date(invoice.invoiceDate), 'dd MMM yyyy') : '-'}
                                            </TableCell>
                                            <TableCell className="p-2 print:py-1 print:px-2">
                                                <span className="font-bold text-[11px] text-primary/80">{invoice.invoiceNumber}</span>
                                            </TableCell>
                                            <TableCell className="p-2 print:py-1 print:px-2 text-right font-bold text-[11px]">
                                                {calculateFinalValue(invoice).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </TableCell>
                                            <TableCell className="p-2 print:py-1 print:px-2 text-right font-bold text-[11px] text-green-700">
                                                {(invoice.paidAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </TableCell>
                                            <TableCell className="p-2 print:py-1 print:px-2 text-center">
                                                <Badge 
                                                    variant="outline"
                                                    className={cn(
                                                        "text-[9px] font-black px-1.5 py-0 h-4 bg-transparent",
                                                        invoice.paymentStatus === 'Paid' ? "border-green-600 text-green-700" : 
                                                        invoice.paymentStatus === 'Credit' ? "border-orange-500 text-orange-700" : 
                                                        "border-red-600 text-red-700"
                                                    )}
                                                >
                                                    {invoice.paymentStatus || 'Unpaid'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="p-2 print:py-1 print:px-2">
                                                <div className="flex flex-col gap-0 text-[10px] leading-tight">
                                                    {invoice.receivedBy && <span><span className="text-muted-foreground font-normal">Rec by:</span> <span className="font-bold">{invoice.receivedBy}</span></span>}
                                                    {invoice.paidTo && <span><span className="text-muted-foreground font-normal">Paid to:</span> <span className="font-bold">{invoice.paidTo}</span></span>}
                                                    {invoice.paymentDate && (
                                                        <span className="text-[9px] text-muted-foreground italic font-normal">
                                                            On {format(new Date(invoice.paymentDate), 'dd MMM yy')}
                                                        </span>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell className="p-2 print:hidden text-right">
                                                <div className="flex justify-end gap-0">
                                                    {!invoice.type && (
                                                        <Button variant="ghost" size="icon" className="h-7 w-7 text-primary" asChild>
                                                            <Link href={`/invoices/${invoice.id}`} title="View Details">
                                                                <Eye className="h-3.5 w-3.5" />
                                                            </Link>
                                                        </Button>
                                                    )}
                                                    <Button variant="ghost" size="icon" className="h-7 w-7 text-orange-600" onClick={() => setEditingInvoice(invoice)} title="Edit Ledger Status">
                                                        <Pencil className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={7} className="text-center py-8 text-muted-foreground text-xs">
                                            No transactions found for this dealer.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                        </div>
                    </CardContent>
                </Card>
            </div>
          </div>

          <Dialog open={!!editingInvoice} onOpenChange={(open) => !open && setEditingInvoice(null)}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Update Ledger Status</DialogTitle>
                    <DialogDescription>
                        Record payment details for invoice <strong>{editingInvoice?.invoiceNumber}</strong>.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleUpdatePayment}>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="status">Payment Status</Label>
                            <Select 
                                value={dialogStatus} 
                                onValueChange={handleStatusChange}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Unpaid">Unpaid</SelectItem>
                                    <SelectItem value="Credit">Credit (Partial)</SelectItem>
                                    <SelectItem value="Paid">Full Paid</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="paidAmount">Amount Received (Rs)</Label>
                            <Input 
                                id="paidAmount" 
                                name="paidAmount" 
                                type="number" 
                                step="any" 
                                value={dialogPaidAmount}
                                onChange={(e) => setDialogPaidAmount(e.target.value)}
                            />
                            <p className="text-[10px] text-muted-foreground font-semibold">
                                Total Invoice Value: Rs {editingInvoice ? calculateFinalValue(editingInvoice).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '0.00'}
                            </p>
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="paymentDate">Payment Date (YYYY-MM-DD)</Label>
                            <Input 
                                id="paymentDate" 
                                name="paymentDate" 
                                type="text" 
                                placeholder="YYYY-MM-DD"
                                defaultValue={editingInvoice?.paymentDate || format(new Date(), 'yyyy-MM-dd')}
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                                <Label htmlFor="receivedBy">Received By</Label>
                                <Input 
                                    id="receivedBy" 
                                    name="receivedBy" 
                                    placeholder="Employee name"
                                    defaultValue={editingInvoice?.receivedBy || ''}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="paidTo">Paid To</Label>
                                <Input 
                                    id="paidTo" 
                                    name="paidTo" 
                                    placeholder="Entity/Person"
                                    defaultValue={editingInvoice?.paidTo || ''}
                                />
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setEditingInvoice(null)}>Cancel</Button>
                        <Button type="submit"><Save className="mr-2 h-4 w-4" /> Save Ledger Entry</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
          </Dialog>

          <Dialog open={isManualEntryOpen} onOpenChange={setIsManualEntryOpen}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Add Manual Ledger Entry</DialogTitle>
                    <DialogDescription>Manually record a transaction for {selectedCustomer?.customerName}.</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleManualEntrySubmit}>
                    <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-2 gap-4">
                             <div className="grid gap-2">
                                <Label>Date (YYYY-MM-DD)</Label>
                                <Input name="invoiceDate" placeholder="YYYY-MM-DD" defaultValue={format(new Date(), 'yyyy-MM-dd')} required />
                            </div>
                            <div className="grid gap-2">
                                <Label>Invoice / Reference #</Label>
                                <Input name="invoiceNumber" placeholder="e.g. BAL-001" required />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                                <Label>Total Amount (Rs)</Label>
                                <Input name="netTotal" type="number" step="any" placeholder="0.00" required />
                            </div>
                            <div className="grid gap-2">
                                <Label>Paid Amount (Rs)</Label>
                                <Input name="paidAmount" type="number" step="any" placeholder="0.00" />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                                <Label>Status</Label>
                                <Select name="paymentStatus" defaultValue="Unpaid">
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Unpaid">Unpaid</SelectItem>
                                        <SelectItem value="Credit">Credit</SelectItem>
                                        <SelectItem value="Paid">Paid</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="grid gap-2">
                                <Label>Payment Date</Label>
                                <Input name="paymentDate" placeholder="YYYY-MM-DD" defaultValue={format(new Date(), 'yyyy-MM-dd')} />
                            </div>
                        </div>
                         <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                                <Label>Received By</Label>
                                <Input name="receivedBy" placeholder="Name" />
                            </div>
                            <div className="grid gap-2">
                                <Label>Paid To</Label>
                                <Input name="paidTo" placeholder="Entity" />
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setIsManualEntryOpen(false)}>Cancel</Button>
                        <Button type="submit">Save Entry</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
          </Dialog>
        </div>
      )}
    </div>
  );
}
