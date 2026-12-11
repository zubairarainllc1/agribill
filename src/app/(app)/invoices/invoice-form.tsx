'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  useFirestore,
  useCollection,
  useMemoFirebase,
} from '@/firebase';
import {
  collection,
  doc,
  writeBatch,
  query,
  orderBy,
  limit,
  getDocs,
  setDoc,
  getDoc,
} from 'firebase/firestore';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from '@/components/ui/table';
import {
  Trash2,
  PlusCircle,
  Package,
  Loader2,
  Save,
  Printer,
  ArrowLeft,
  Check,
  ChevronsUpDown,
  Search,
  ChevronRight,
  ChevronLeft,
  Pencil,
} from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import Link from 'next/link';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import Image from 'next/image';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useIsMobile } from '@/hooks/use-mobile';

// Schemas
const companyInfoSchema = z.object({
  companyName: z.string().min(1, 'Company name is required.'),
  tagline: z.string().optional(),
  address: z.string().min(1, 'Address is required.'),
  phoneNumber: z.string().min(1, 'Phone number is required.'),
  email: z.string().email('Invalid email address.'),
  gstNtnNumber: z.string().optional(),
  authorizedSignatureName: z.string().optional(),
});

const invoiceItemSchema = z.object({
  stockItemId: z.string().optional(),
  availableQuantity: z.number().optional(),
  itemName: z.string().min(1, 'Item name is required.'),
  packing: z.string().optional(),
  size: z.string().optional(),
  quantity: z.preprocess((val) => (val === "" || val === undefined ? undefined : Number(val)), z.number().min(0.01, 'Qty required')),
  unitPrice: z.preprocess((val) => (val === "" || val === undefined ? undefined : Number(val)), z.number().min(0, 'Price required')),
  total: z.number(),
  discountPercentage: z.number().min(0).max(100).optional().default(0),
  discountAmount: z.number().min(0).optional().default(0),
  netAmount: z.number(),
});

const customerSchema = z.object({
  id: z.string().optional(),
  customerName: z.string().min(1, 'Customer name is required.'),
  customerPhone: z.string().optional(),
  areaCity: z.string().min(1, "City is required."),
  customerAddress: z.string().optional(),
  dealerName: z.string().optional(),
});

const invoiceSchema = z.object({
  id: z.string().optional(),
  invoiceNumber: z.string().min(1, 'Invoice number is required.'),
  invoiceDate: z.string(),
  customer: customerSchema,
  items: z.array(invoiceItemSchema).min(1, 'Invoice must have at least one item.'),
  grossTotal: z.number(),
  totalDiscount: z.number(),
  netTotal: z.number(),
  specialDiscount: z.number().optional(),
  salesTax: z.number().optional(),
  advanceIncomeTax: z.number().optional(),
  companyInfo: companyInfoSchema.optional(),
});

type InvoiceFormValues = z.infer<typeof invoiceSchema>;

const defaultCompanyInfo = {
  companyName: 'Land Crop Science',
  tagline: 'Protecting Crop Sustaining Growth',
  address: 'Gulshan-e-Zealpak Society,\nHyderabad C-Block 206.',
  phoneNumber: '0312-3519810',
  email: 'mshabir028@gmail.com',
  gstNtnNumber: '',
  authorizedSignatureName: 'Muhammad Shabir',
};

export function InvoiceForm({ existingInvoice }: { existingInvoice?: any }) {
  const firestore = useFirestore();
  const router = useRouter();
  const isMobile = useIsMobile();
  const { toast } = useToast();
  const [isFormLoading, setFormLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isCustomerPopoverOpen, setIsCustomerPopoverOpen] = useState(false);
  const [isStockDialogOpen, setIsStockDialogOpen] = useState(false);
  const [stockSearchTerm, setStockSearchTerm] = useState('');
  
  // Wizard State (Mobile Only)
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [wizardItem, setWizardItem] = useState<any>({
    itemName: '',
    packing: 'Bottle',
    size: '',
    quantity: undefined,
    unitPrice: undefined,
    discountPercentage: 0,
    total: 0,
    discountAmount: 0,
    netAmount: 0,
  });

  const customersQuery = useMemoFirebase(() => firestore ? collection(firestore, 'customers') : null, [firestore]);
  const { data: customers } = useCollection<any>(customersQuery);

  const stockItemsQuery = useMemoFirebase(() => firestore ? collection(firestore, 'users', 'shared-user', 'stockItems'): null, [firestore]);
  const { data: stockItems } = useCollection<any>(stockItemsQuery);
  
  const filteredStockItems = useMemo(() => {
    if (!stockItems) return [];
    return stockItems.filter(item =>
      item.itemName.toLowerCase().includes(stockSearchTerm.toLowerCase()) ||
      (item.packing && item.packing.toLowerCase().includes(stockSearchTerm.toLowerCase()))
    );
  }, [stockItems, stockSearchTerm]);

  const form = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: {
      items: [],
      grossTotal: 0,
      totalDiscount: 0,
      netTotal: 0,
      specialDiscount: 0,
      salesTax: 0,
      advanceIncomeTax: 0,
    }
  });

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
    trigger,
    reset,
  } = form;

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  const watchedItems = useWatch({ control, name: 'items' });
  const specialDiscount = watch('specialDiscount') || 0;
  const salesTax = watch('salesTax') || 0;
  const advanceIncomeTax = watch('advanceIncomeTax') || 0;

  // Initialize form
  useEffect(() => {
    const setup = async () => {
      if (!firestore) return;
      setFormLoading(true);
      
      let companyData;
      const companyInfoRef = doc(firestore, 'companyInfo', 'main');

      try {
        const companySnap = await getDoc(companyInfoRef);
        const fetchedData = companySnap.data() || {};
        
        companyData = {
            companyName: fetchedData.companyName || defaultCompanyInfo.companyName,
            tagline: fetchedData.tagline || defaultCompanyInfo.tagline,
            address: fetchedData.address || defaultCompanyInfo.address,
            phoneNumber: fetchedData.phoneNumber || defaultCompanyInfo.phoneNumber,
            email: fetchedData.email || defaultCompanyInfo.email,
            gstNtnNumber: fetchedData.gstNtnNumber || defaultCompanyInfo.gstNtnNumber,
            authorizedSignatureName: fetchedData.authorizedSignatureName || defaultCompanyInfo.authorizedSignatureName,
        };

        if (!companySnap.exists()) {
            await setDoc(companyInfoRef, companyData, { merge: true });
        }
      } catch (e) {
        console.error("Error fetching company info:", e);
        companyData = defaultCompanyInfo;
      }

      if (existingInvoice) {
        // CRITICAL: Ensure reset is called with the full invoice including items array
        reset({
          ...existingInvoice,
          companyInfo: existingInvoice.companyInfo || companyData,
        });
      } else {
        const invoicesRef = collection(firestore, 'users', 'shared-user', 'invoices');
        const q = query(invoicesRef, orderBy('invoiceNumber', 'desc'), limit(1));
        const querySnapshot = await getDocs(q);
        let nextInvNum = 1;
        if (!querySnapshot.empty) {
          const lastInv = querySnapshot.docs[0].data();
          const lastNum = parseInt(lastInv.invoiceNumber.split('-')[1] || '0');
          if (!isNaN(lastNum)) {
            nextInvNum = lastNum + 1;
          }
        }
        reset({
          invoiceNumber: `INV-${String(nextInvNum).padStart(4, '0')}`,
          invoiceDate: format(new Date(), 'yyyy-MM-dd'),
          customer: { customerName: '', areaCity: '' },
          items: [],
          grossTotal: 0,
          totalDiscount: 0,
          netTotal: 0,
          specialDiscount: 0,
          salesTax: 0,
          advanceIncomeTax: 0,
          companyInfo: companyData,
        });
      }
      setFormLoading(false);
    };

    setup();
  }, [firestore, existingInvoice, reset]);

  // Handle Calculations
  const updateRowCalculations = (index: number, fieldChanged: 'qty' | 'price' | 'disc_pct' | 'disc_amt') => {
    const currentValues = form.getValues().items[index];
    const qty = Number(currentValues.quantity) || 0;
    const up = Number(currentValues.unitPrice) || 0;
    const total = qty * up;
    
    let discP = Number(currentValues.discountPercentage) || 0;
    let discAmt = Number(currentValues.discountAmount) || 0;

    if (fieldChanged === 'qty' || fieldChanged === 'price' || fieldChanged === 'disc_pct') {
        discAmt = total * (discP / 100);
    } else if (fieldChanged === 'disc_amt') {
        discP = total > 0 ? (discAmt / total) * 100 : 0;
    }

    const netAmt = total - discAmt;

    setValue(`items.${index}.total`, parseFloat(total.toFixed(2)));
    setValue(`items.${index}.discountPercentage`, parseFloat(discP.toFixed(2)));
    setValue(`items.${index}.discountAmount`, parseFloat(discAmt.toFixed(2)));
    setValue(`items.${index}.netAmount`, parseFloat(netAmt.toFixed(2)));
    
    updateGlobalTotals();
  };

  const updateGlobalTotals = () => {
    const items = form.getValues().items;
    let totalGross = 0;
    let totalDisc = 0;

    items.forEach(item => {
        totalGross += (item.total || 0);
        totalDisc += (item.discountAmount || 0);
    });

    const netTotal = totalGross - totalDisc;
    setValue('grossTotal', parseFloat(totalGross.toFixed(2)));
    setValue('totalDiscount', parseFloat(totalDisc.toFixed(2)));
    setValue('netTotal', parseFloat(netTotal.toFixed(2)));
  }

  const addProduct = () => {
    if (isMobile) {
        setEditingIndex(null);
        setWizardStep(1);
        setWizardItem({
            itemName: '',
            packing: 'Bottle',
            size: '',
            quantity: undefined,
            unitPrice: undefined,
            discountPercentage: 0,
            total: 0,
            discountAmount: 0,
            netAmount: 0,
        });
        setIsWizardOpen(true);
    } else {
        append({
            itemName: '',
            packing: 'Bottle',
            size: '',
            quantity: undefined as any,
            unitPrice: undefined as any,
            total: 0,
            discountPercentage: 0,
            discountAmount: 0,
            netAmount: 0,
        });
    }
  };

  const editItemInWizard = (index: number) => {
    const item = form.getValues().items[index];
    setEditingIndex(index);
    setWizardItem(item);
    setWizardStep(1);
    setIsWizardOpen(true);
  };
  
  const addFromStock = (stockItem: any) => {
    const newItem = {
        stockItemId: stockItem.id,
        availableQuantity: stockItem.quantity,
        itemName: stockItem.itemName,
        packing: stockItem.packing || 'Bottle',
        size: stockItem.size || '',
        quantity: undefined as any,
        unitPrice: stockItem.unitPrice,
        total: 0,
        discountPercentage: 0,
        discountAmount: 0,
        netAmount: 0,
    };

    if (isMobile) {
        setEditingIndex(null);
        setWizardItem(newItem);
        setWizardStep(1);
        setIsWizardOpen(true);
    } else {
        append(newItem);
    }
    setIsStockDialogOpen(false);
  }

  // Wizard Calculations (Mobile)
  const wizardCalculations = useMemo(() => {
    const qty = Number(wizardItem.quantity) || 0;
    const up = Number(wizardItem.unitPrice) || 0;
    const discP = Number(wizardItem.discountPercentage) || 0;
    const total = qty * up;
    const discAmt = total * (discP / 100);
    const netAmt = total - discAmt;
    return { total, discAmt, netAmt };
  }, [wizardItem]);

  const saveWizardItem = () => {
    const finalItem = {
        ...wizardItem,
        total: wizardCalculations.total,
        discountAmount: wizardCalculations.discAmt,
        netAmount: wizardCalculations.netAmt,
    };
    if (editingIndex !== null) {
        setValue(`items.${editingIndex}`, finalItem);
    } else {
        append(finalItem);
    }
    updateGlobalTotals();
    setIsWizardOpen(false);
  };

  const onSubmit = async (data: InvoiceFormValues) => {
    if (!firestore) {
        toast({ variant: 'destructive', title: 'Error', description: 'Database not connected.' });
        return;
    }
    setIsSaving(true);
    try {
        const batch = writeBatch(firestore);

        const companyInfoRef = doc(firestore, 'companyInfo', 'main');
        if (data.companyInfo) {
          batch.set(companyInfoRef, data.companyInfo, { merge: true });
        }

        let customerId = data.customer.id;
        if (!customerId && data.customer.customerName) {
            const customerRef = doc(collection(firestore, 'customers'));
            customerId = customerRef.id;
            const newCustomerData = { ...data.customer, id: customerId };
            batch.set(customerRef, newCustomerData);
            setValue('customer', newCustomerData);
        } else if (customerId) {
            const customerRef = doc(firestore, 'customers', customerId);
            batch.set(customerRef, data.customer, { merge: true });
        }

        const finalInvoiceData = {
          ...data,
          customer: { ...data.customer, id: customerId },
          companyInfo: data.companyInfo,
          updatedAt: new Date().toISOString(),
        };

        if (data.id || existingInvoice?.id) {
            const idToUpdate = data.id || existingInvoice?.id;
            const invoiceRef = doc(firestore, 'users', 'shared-user', 'invoices', idToUpdate);
            batch.set(invoiceRef, finalInvoiceData, { merge: true });
        } else {
            const invoiceRef = doc(collection(firestore, 'users', 'shared-user', 'invoices'));
            finalInvoiceData.id = invoiceRef.id;
            finalInvoiceData.createdAt = new Date().toISOString();
            batch.set(invoiceRef, finalInvoiceData);

            data.items.forEach(item => {
                if(item.stockItemId) {
                    const stockRef = doc(firestore, 'users', 'shared-user', 'stockItems', item.stockItemId);
                    const originalStock = stockItems?.find(s => s.id === item.stockItemId);
                    if (originalStock) {
                        const newQuantity = originalStock.quantity - (Number(item.quantity) || 0);
                        batch.update(stockRef, { quantity: newQuantity });
                    }
                }
            });
        }
        
        await batch.commit();
        toast({
            title: (data.id || existingInvoice?.id) ? 'Invoice Updated!' : 'Invoice Saved!',
            description: `Invoice ${data.invoiceNumber} has been successfully saved.`,
        });

        router.push('/invoices');

    } catch (error: any) {
         toast({
            variant: 'destructive',
            title: 'Error saving invoice',
            description: error.message || "An unknown error occurred.",
        });
    }

    setIsSaving(false);
  };

  const netTotal = watch('netTotal') || 0;
  const invoiceValue = netTotal + (netTotal * (salesTax / 100)) + (netTotal * (advanceIncomeTax / 100)) - specialDiscount;

  if (isFormLoading) {
     return <div className="flex h-[80vh] items-center justify-center"><Loader2 className="h-16 w-16 animate-spin text-primary" /></div>;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <div className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/invoices"><ArrowLeft className="mr-2 h-4 w-4" />Back to Invoices</Link>
            </Button>
             <h1 className="text-3xl font-bold tracking-tight mt-4">
              {existingInvoice ? `Edit Invoice ${existingInvoice.invoiceNumber}`: 'Generate New Invoice'}
            </h1>
            <p className="text-muted-foreground">
              Fill in the details below to create or update an invoice.
            </p>
          </div>
        </div>

        <Card>
            <CardHeader><CardTitle>1. Company Details</CardTitle><CardDescription>This information will appear on the invoice.</CardDescription></CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="space-y-2"><Label>Company Name *</Label><Input {...register('companyInfo.companyName')} />{errors.companyInfo?.companyName && <p className="text-destructive text-sm">{errors.companyInfo.companyName.message}</p>}</div>
                <div className="space-y-2"><Label>Tagline</Label><Input {...register('companyInfo.tagline')} /></div>
                <div className="space-y-2"><Label>Address *</Label><Textarea {...register('companyInfo.address')} />{errors.companyInfo?.address && <p className="text-destructive text-sm">{errors.companyInfo.address.message}</p>}</div>
                <div className="space-y-2"><Label>Phone *</Label><Input {...register('companyInfo.phoneNumber')} />{errors.companyInfo?.phoneNumber && <p className="text-destructive text-sm">{errors.companyInfo.phoneNumber.message}</p>}</div>
                <div className="space-y-2"><Label>Email *</Label><Input type="email" {...register('companyInfo.email')} />{errors.companyInfo?.email && <p className="text-destructive text-sm">{errors.companyInfo.email.message}</p>}</div>
                <div className="space-y-2"><Label>GST / NTN</Label><Input {...register('companyInfo.gstNtnNumber')} /></div>
                <div className="space-y-2">
                    <Label>Company Logo</Label>
                    <div className="shrink-0 pt-2">
                        <Image
                            src="/logo.png"
                            alt="Company Logo"
                            width={64}
                            height={64}
                            className="rounded-md object-contain border bg-white p-1"
                            unoptimized
                        />
                    </div>
                </div>
                <div className="space-y-2"><Label>Authorized Signature</Label><Input {...register('companyInfo.authorizedSignatureName')} /></div>
            </CardContent>
        </Card>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
                <CardHeader><CardTitle>Invoice Details</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                        <Label htmlFor="invoice-number">Invoice Number *</Label>
                        <Input id="invoice-number" {...register('invoiceNumber')} />
                        {errors.invoiceNumber && <p className="text-destructive text-sm">{errors.invoiceNumber.message}</p>}
                    </div>
                     <div className="space-y-2">
                        <Label htmlFor="invoice-date">Invoice Date *</Label>
                        <Input 
                            id="invoice-date" 
                            type="text" 
                            placeholder="YYYY-MM-DD"
                            {...register('invoiceDate')} 
                        />
                    </div>
                </CardContent>
            </Card>
             <Card>
                <CardHeader><CardTitle>2. Customer Information</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-2 gap-6">
                    <div className="space-y-2 col-span-2">
                        <Label>Customer Name *</Label>
                        <Popover open={isCustomerPopoverOpen} onOpenChange={setIsCustomerPopoverOpen}>
                            <PopoverTrigger asChild>
                            <Button variant="outline" role="combobox" aria-expanded={isCustomerPopoverOpen} className="w-full justify-between font-normal text-left px-3">
                                <span className="truncate">{watch('customer.customerName') || "Select or create customer..."}</span>
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                            <Command>
                                <CommandInput placeholder="Search or type to create..." onValueChange={(search) => { 
                                    const existingCustomer = customers?.find(c => c.customerName.toLowerCase() === search.toLowerCase());
                                    if (!existingCustomer) {
                                        setValue('customer', {
                                            id: undefined,
                                            customerName: search,
                                            customerPhone: '',
                                            areaCity: '',
                                            customerAddress: '',
                                            dealerName: '',
                                        });
                                    }
                                }}/>
                                <CommandList>
                                    <CommandEmpty>No customer found. A new customer will be created.</CommandEmpty>
                                    <CommandGroup>
                                    {customers?.map((customer) => (
                                        <CommandItem key={customer.id} value={customer.customerName} onSelect={(currentValue) => {
                                            const selected = customers.find(c => c.customerName.toLowerCase() === currentValue.toLowerCase());
                                            if (selected) {
                                                setValue('customer.id', selected.id, { shouldDirty: true });
                                                setValue('customer.customerName', selected.customerName, { shouldDirty: true });
                                                setValue('customer.customerPhone', selected.customerPhone || '', { shouldDirty: true });
                                                setValue('customer.areaCity', selected.areaCity, { shouldDirty: true });
                                                setValue('customer.customerAddress', selected.customerAddress || '', { shouldDirty: true });
                                                setValue('customer.dealerName', selected.dealerName || '', { shouldDirty: true });
                                                trigger('customer');
                                            }
                                            setIsCustomerPopoverOpen(false);
                                        }}>
                                        <Check className={cn("mr-2 h-4 w-4", watch('customer.id') === customer.id ? "opacity-100" : "opacity-0")}/>
                                        {customer.customerName}
                                        </CommandItem>
                                    ))}
                                    </CommandGroup>
                                </CommandList>
                            </Command>
                            </PopoverContent>
                        </Popover>
                        {errors.customer?.customerName && <p className="text-destructive text-sm">{errors.customer.customerName.message}</p>}
                    </div>
                    <div className="space-y-2"><Label>Phone</Label><Input {...register('customer.customerPhone')} /></div>
                    <div className="space-y-2"><Label>Area / City *</Label><Input {...register('customer.areaCity')} />{errors.customer?.areaCity && <p className="text-destructive text-sm">{errors.customer.areaCity.message}</p>}</div>
                    <div className="space-y-2 col-span-2"><Label>Address</Label><Textarea {...register('customer.customerAddress')} /></div>
                    <div className="space-y-2 col-span-2"><Label>Dealer Name</Label><Input {...register('customer.dealerName')} /></div>
                </CardContent>
            </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>3. Products & Items</CardTitle>
            <CardDescription>Add products to the invoice.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
            <Table className="w-full border-separate border-spacing-0">
              <TableHeader className="hidden md:table-header-group">
                <TableRow>
                  <TableHead className="w-12 px-2 py-3 border-b">#</TableHead>
                  <TableHead className="min-w-[200px] px-2 py-3 border-b">Item Name</TableHead>
                  <TableHead className="w-[100px] px-2 py-3 border-b">Packing</TableHead>
                  <TableHead className="w-[100px] px-2 py-3 border-b">Size</TableHead>
                  <TableHead className="w-[100px] px-2 py-3 border-b">Qty</TableHead>
                  <TableHead className="w-[140px] px-2 py-3 border-b">Unit Price</TableHead>
                  <TableHead className="w-[120px] px-2 py-3 border-b">Total</TableHead>
                  <TableHead className="w-[90px] px-2 py-3 border-b">Disc %</TableHead>
                  <TableHead className="w-[110px] px-2 py-3 border-b">Disc Amt</TableHead>
                  <TableHead className="w-[120px] px-2 py-3 text-right border-b">Net Amt</TableHead>
                  <TableHead className="w-10 px-2 py-3 border-b"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fields.map((field, index) => (
                  <TableRow key={field.id} className="flex flex-col md:table-row border-b md:border-none p-4 md:p-0">
                    <TableCell className="px-2 py-2 md:table-cell border-none font-bold text-muted-foreground">
                        <div className="md:hidden flex items-center justify-between mb-2">
                            <span className="font-bold text-primary">Item #{index + 1}</span>
                            <div className="flex gap-1">
                                <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => editItemInWizard(index)}>
                                    <Pencil className="h-4 w-4 text-primary" />
                                </Button>
                                <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => remove(index)}>
                                    <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                            </div>
                        </div>
                        <span className="hidden md:inline">{index + 1}</span>
                    </TableCell>

                    <TableCell className="px-2 py-2 md:table-cell border-none">
                        <Label className="md:hidden text-[10px] uppercase text-muted-foreground font-bold mb-1 block">Item Name</Label>
                        <Input className="h-9 text-sm" {...register(`items.${index}.itemName`)} placeholder="Item Name"/>
                    </TableCell>

                    <TableCell className="px-2 py-2 md:table-cell border-none">
                        <Label className="md:hidden text-[10px] uppercase text-muted-foreground font-bold mb-1 block">Packing</Label>
                        <Select
                            onValueChange={(value) => setValue(`items.${index}.packing`, value)}
                            value={watch(`items.${index}.packing`) || 'Bottle'}
                        >
                            <SelectTrigger className="h-9 text-sm min-w-[100px]">
                                <SelectValue placeholder="Packing" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Bottle">Bottle</SelectItem>
                                <SelectItem value="Packing">Packing</SelectItem>
                                <SelectItem value="Box">Box</SelectItem>
                            </SelectContent>
                        </Select>
                    </TableCell>

                    <TableCell className="px-2 py-2 md:table-cell border-none">
                        <Label className="md:hidden text-[10px] uppercase text-muted-foreground font-bold mb-1 block">Size</Label>
                        <Input className="h-9 text-sm min-w-[80px]" {...register(`items.${index}.size`)} placeholder="e.g. 1 LTR"/>
                    </TableCell>

                    <TableCell className="px-2 py-2 md:table-cell border-none">
                        <Label className="md:hidden text-[10px] uppercase text-muted-foreground font-bold mb-1 block">Quantity</Label>
                        <Input 
                            className="h-9 text-sm w-full min-w-[80px]" 
                            type="number" 
                            step="any" 
                            {...register(`items.${index}.quantity`, {
                                onChange: (e) => updateRowCalculations(index, 'qty')
                            })} 
                        />
                    </TableCell>

                    <TableCell className="px-2 py-2 md:table-cell border-none">
                        <Label className="md:hidden text-[10px] uppercase text-muted-foreground font-bold mb-1 block">Unit Price</Label>
                        <Input 
                            className="h-9 text-sm w-full min-w-[120px]" 
                            type="number" 
                            step="any" 
                            {...register(`items.${index}.unitPrice`, {
                                onChange: (e) => updateRowCalculations(index, 'price')
                            })}
                        />
                    </TableCell>

                    <TableCell className="px-2 py-2 md:table-cell text-sm text-muted-foreground border-none">
                        <Label className="md:hidden text-[10px] uppercase text-muted-foreground font-bold mb-1 block">Total</Label>
                        <div className="flex items-center h-9 md:h-auto">
                            <span className="whitespace-nowrap">Rs {watch(`items.${index}.total`, 0).toFixed(2)}</span>
                        </div>
                    </TableCell>

                    <TableCell className="px-2 py-2 md:table-cell border-none">
                        <Label className="md:hidden text-[10px] uppercase text-muted-foreground font-bold mb-1 block">Disc %</Label>
                        <Input 
                            className="h-9 text-sm min-w-[70px]" 
                            type="number" 
                            step="any" 
                            {...register(`items.${index}.discountPercentage`, {
                                onChange: (e) => updateRowCalculations(index, 'disc_pct')
                            })}
                        />
                    </TableCell>

                    <TableCell className="px-2 py-2 md:table-cell border-none">
                        <Label className="md:hidden text-[10px] uppercase text-muted-foreground font-bold mb-1 block">Disc Amount</Label>
                        <Input 
                            className="h-9 text-sm min-w-[100px]" 
                            type="number" 
                            step="any" 
                            {...register(`items.${index}.discountAmount`, {
                                onChange: (e) => updateRowCalculations(index, 'disc_amt')
                            })}
                        />
                    </TableCell>

                    <TableCell className="px-2 py-2 md:table-cell font-bold text-sm text-right border-none bg-primary/5 md:bg-transparent rounded md:rounded-none">
                        <Label className="md:hidden text-[10px] uppercase text-primary font-black mb-1 block text-left">Net Amount</Label>
                        <div className="flex items-center justify-end h-9 md:h-auto">
                            <span className="text-primary md:text-foreground whitespace-nowrap">Rs {watch(`items.${index}.netAmount`, 0).toFixed(2)}</span>
                        </div>
                    </TableCell>

                    <TableCell className="hidden md:table-cell px-2 py-2 border-none">
                        <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={addProduct} className="flex-1 sm:flex-none">
                <PlusCircle className="mr-2 h-4 w-4" /> {isMobile ? 'Add Item (Wizard)' : 'Add Manual Item'}
              </Button>
               <Dialog open={isStockDialogOpen} onOpenChange={setIsStockDialogOpen}>
                <DialogTrigger asChild>
                    <Button type="button" variant="secondary" className="flex-1 sm:flex-none">
                        <Package className="mr-2 h-4 w-4"/> Add from Stock
                    </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                    <DialogHeader><DialogTitle>Select from Stock</DialogTitle></DialogHeader>
                     <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input placeholder="Search stock items..." className="pl-10" value={stockSearchTerm} onChange={(e) => setStockSearchTerm(e.target.value)}/>
                    </div>
                    <ScrollArea className="h-[300px] border rounded-md">
                        {filteredStockItems && filteredStockItems.length > 0 ? (
                            <div className="p-2 space-y-1">
                                {filteredStockItems.map(item => (
                                    <div key={item.id} className="flex items-center justify-between p-2 rounded-md hover:bg-muted">
                                        <div>
                                            <p className="font-medium">{item.itemName} <span className="text-sm text-muted-foreground">({item.packing || 'N/A'})</span></p>
                                            <p className="text-sm text-muted-foreground">Size: {item.size} • Price: Rs {item.unitPrice?.toFixed(2)} • Available: {item.quantity}</p>
                                        </div>
                                        <Button variant="outline" size="sm" onClick={() => addFromStock(item)}>
                                            Add
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="flex items-center justify-center h-full"><p className="text-muted-foreground">No items found.</p></div>
                        )}
                    </ScrollArea>
                </DialogContent>
               </Dialog>
            </div>
          </CardContent>
        </Card>
        
        <Card>
            <CardHeader><CardTitle>4. Totals & Taxes</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1.5"><Label>Special Discount (Amount)</Label><Input type="number" {...register('specialDiscount', { valueAsNumber: true })} /></div>
                    <div className="space-y-1.5"><Label>Sales Tax (%)</Label><Input type="number" {...register('salesTax', { valueAsNumber: true })} /></div>
                    <div className="space-y-1.5"><Label>Advance Income Tax (%)</Label><Input type="number" {...register('advanceIncomeTax', { valueAsNumber: true })} /></div>
                </div>
                <div className="space-y-4">
                    <Card className="bg-muted/50">
                        <CardContent className="p-6 space-y-4">
                            <div className="flex justify-between items-center text-sm"><span className="text-muted-foreground">Gross Total</span><span>Rs {watch('grossTotal', 0).toFixed(2)}</span></div>
                            <div className="flex justify-between items-center text-sm"><span className="text-muted-foreground">Item Discounts</span><span>- Rs {watch('totalDiscount', 0).toFixed(2)}</span></div>
                            <Separator />
                            <div className="flex justify-between items-center font-semibold text-lg"><span>Net Total</span><span>Rs {watch('netTotal', 0).toFixed(2)}</span></div>
                            <Separator />
                            <div className="flex justify-between items-center text-primary font-bold text-xl pt-2">
                                <span>Invoice Value</span>
                                <span>Rs {invoiceValue.toFixed(2)}</span>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </CardContent>
            <CardFooter className="flex-row-reverse justify-start gap-2 border-t pt-6">
                 <Button type="submit" disabled={isSaving}>
                    {isSaving ? <Loader2 className="animate-spin h-4 w-4" /> : <Save className="mr-2 h-4 w-4" />}
                    {existingInvoice ? 'Save Changes' : 'Save Invoice'}
                </Button>
                <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                        const currentData = form.getValues();
                        sessionStorage.setItem('invoice-preview', JSON.stringify(currentData));
                        window.open(`/invoices/preview`, '_blank');
                    }}
                >
                    <Printer className="mr-2 h-4 w-4" />
                    Preview & Print
                </Button>
            </CardFooter>
        </Card>
      </div>

      <Dialog open={isWizardOpen} onOpenChange={setIsWizardOpen}>
          <DialogContent className="sm:max-w-md">
              <DialogHeader>
                  <DialogTitle>{editingIndex !== null ? 'Edit Item' : 'Add Item'} - Step {wizardStep} of 4</DialogTitle>
                  <div className="bg-primary/5 p-3 rounded-lg border border-primary/10 mt-2 space-y-1">
                      <div className="flex justify-between text-xs font-semibold text-muted-foreground uppercase">
                          <span>Total</span>
                          <span>Disc.</span>
                          <span className="text-primary">Net</span>
                      </div>
                      <div className="flex justify-between font-bold text-sm">
                          <span>Rs {wizardCalculations.total.toFixed(2)}</span>
                          <span className="text-destructive">- Rs {wizardCalculations.discAmt.toFixed(2)}</span>
                          <span className="text-primary">Rs {wizardCalculations.netAmt.toFixed(2)}</span>
                      </div>
                  </div>
              </DialogHeader>

              <div className="py-6 min-h-[200px]">
                  {wizardStep === 1 && (
                      <div className="space-y-4 animate-in fade-in slide-in-from-right-4">
                          <Label>Item Name *</Label>
                          <Input 
                            value={wizardItem.itemName} 
                            onChange={(e) => setWizardItem({...wizardItem, itemName: e.target.value})} 
                            placeholder="Enter item name..."
                            className="h-12 text-lg"
                          />
                      </div>
                  )}

                  {wizardStep === 2 && (
                      <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
                          <div className="space-y-2">
                              <Label>Packing Type</Label>
                              <Select 
                                value={wizardItem.packing} 
                                onValueChange={(val) => setWizardItem({...wizardItem, packing: val})}
                              >
                                  <SelectTrigger className="h-12">
                                      <SelectValue placeholder="Select Packing" />
                                  </SelectTrigger>
                                  <SelectContent>
                                      <SelectItem value="Bottle">Bottle</SelectItem>
                                      <SelectItem value="Packing">Packing</SelectItem>
                                      <SelectItem value="Box">Box</SelectItem>
                                  </SelectContent>
                              </Select>
                          </div>
                          <div className="space-y-2">
                              <Label>Size (e.g., 1 LTR, 500 ML, 100 GM)</Label>
                              <Input 
                                value={wizardItem.size} 
                                onChange={(e) => setWizardItem({...wizardItem, size: e.target.value})} 
                                placeholder="e.g. 500 ML"
                                className="h-12"
                              />
                          </div>
                      </div>
                  )}

                  {wizardStep === 3 && (
                      <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
                          <div className="space-y-2">
                              <Label>Quantity</Label>
                              <Input 
                                type="number" 
                                value={wizardItem.quantity === undefined ? '' : wizardItem.quantity} 
                                onChange={(e) => setWizardItem({...wizardItem, quantity: e.target.value === '' ? undefined : Number(e.target.value)})} 
                                className="h-12 text-lg"
                                placeholder="Enter Qty"
                              />
                          </div>
                          <div className="space-y-2">
                              <Label>Unit Price (Rs)</Label>
                              <Input 
                                type="number" 
                                value={wizardItem.unitPrice === undefined ? '' : wizardItem.unitPrice} 
                                onChange={(e) => setWizardItem({...wizardItem, unitPrice: e.target.value === '' ? undefined : Number(e.target.value)})} 
                                className="h-12 text-lg"
                                placeholder="Enter Price"
                              />
                          </div>
                      </div>
                  )}

                  {wizardStep === 4 && (
                      <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
                          <div className="space-y-4">
                              <Label>Discount Percentage (%)</Label>
                              <div className="flex items-center gap-4">
                                <Input 
                                    type="number" 
                                    value={wizardItem.discountPercentage} 
                                    onChange={(e) => setWizardItem({...wizardItem, discountPercentage: Number(e.target.value)})} 
                                    className="h-12 text-2xl font-bold flex-1"
                                />
                                <div className="text-right">
                                    <p className="text-[10px] text-muted-foreground uppercase font-bold">Disc. Amount</p>
                                    <p className="text-lg font-black text-destructive">Rs {wizardCalculations.discAmt.toFixed(2)}</p>
                                </div>
                              </div>
                          </div>
                      </div>
                  )}
              </div>

              <DialogFooter className="flex-row justify-between gap-2 border-t pt-4">
                  <div className="flex gap-2 w-full">
                      {wizardStep > 1 && (
                          <Button type="button" variant="outline" onClick={() => setWizardStep(wizardStep - 1)} className="flex-1 h-12">
                              <ChevronLeft className="mr-2 h-4 w-4" /> Back
                          </Button>
                      )}
                      {wizardStep < 4 ? (
                          <Button 
                            type="button" 
                            onClick={() => setWizardStep(wizardStep + 1)} 
                            className="flex-1 h-12"
                            disabled={wizardStep === 1 && !wizardItem.itemName}
                          >
                              Next <ChevronRight className="ml-2 h-4 w-4" />
                          </Button>
                      ) : (
                          <Button type="button" onClick={saveWizardItem} className="flex-1 h-12 bg-primary">
                              {editingIndex !== null ? 'Update Item' : 'Add to Invoice'}
                          </Button>
                      )}
                  </div>
              </DialogFooter>
          </DialogContent>
      </Dialog>
    </form>
  );
}
