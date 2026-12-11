'use client';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import {
  Package,
  PackageCheck,
  IndianRupee,
  AlertTriangle,
  PlusCircle,
  Loader2,
  Trash2,
  Pencil,
  Database,
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, deleteDocumentNonBlocking } from '@/firebase';
import { collection, doc, writeBatch } from 'firebase/firestore';
import { useMemo, useState } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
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
import { useToast } from '@/hooks/use-toast';

const SEED_PRODUCTS = [
  // Original 12 Products
  { itemName: "ACETACHLOR 50% EC", size: "1 LTR", packing: "Bottle", unitPrice: 2225, quantity: 10000 },
  { itemName: "BERMUDA 25% OD (Nicosulfuron Methyl 0.9% + Fluro Sulfon 0.6% + MCPA / Isooctyl)", size: "400 ML", packing: "Bottle", unitPrice: 2350, quantity: 10000 },
  { itemName: "BROMOXINAL + MCPA 40% (W/V) EC", size: "800 ML", packing: "Bottle", unitPrice: 3625, quantity: 10000 },
  { itemName: "CALMI 15% EC (Quizalofop - Ethyle)", size: "500 ML", packing: "Bottle", unitPrice: 2200, quantity: 10000 },
  { itemName: "FULL CLEAR 50% EC (Oxyfluorfen 5% + Metolachlor 30% + Pendi 15%)", size: "800 ML", packing: "Bottle", unitPrice: 3000, quantity: 10000 },
  { itemName: "GENGWEI 55% SC (Atrazine + Mesotrione)", size: "1 LTR", packing: "Bottle", unitPrice: 2700, quantity: 10000 },
  { itemName: "PANDIMETHALINE 33% EC", size: "800 ML", packing: "Bottle", unitPrice: 2875, quantity: 10000 },
  { itemName: "PENDI 17% + ACETACHLOR 25% = 42 EC (Recall Full Clear)", size: "800 ML", packing: "Bottle", unitPrice: 2400, quantity: 10000 },
  { itemName: "S. METACLORE 96 EC", size: "800 ML", packing: "Bottle", unitPrice: 3100, quantity: 10000 },
  { itemName: "TRI ULTRA 25% OD (Nicosulfuron Methyl 0.9% + Fluro Sulfon 0.6% + MCPA / Isooctyl 2%)", size: "400 ML", packing: "Bottle", unitPrice: 2450, quantity: 10000 },
  { itemName: "WALTER SUPER 48% (W/V) SC MCPA 33.8% + Fluro 11.42% + Florasulam 0.37%", size: "350 ML", packing: "Bottle", unitPrice: 1450, quantity: 10000 },
  { itemName: "WINSTA 30% WP", size: "100 GM", packing: "Packing", unitPrice: 1550, quantity: 10000 },
  
  // Fertilizers & Zinc
  { itemName: "VITA PLUS NPK 8.8.8.6", size: "1 LTR", packing: "Bottle", unitPrice: 1200, quantity: 10000 },
  { itemName: "VITA PLUS NPK 8.8.8.6", size: "500 ML", packing: "Bottle", unitPrice: 720, quantity: 10000 },
  { itemName: "WINGRO ZINC", size: "3 KG", packing: "Packing", unitPrice: 1300, quantity: 10000 },
  { itemName: "ZINC 10%", size: "3 LTR", packing: "Bottle", unitPrice: 1275, quantity: 10000 },
  { itemName: "ZINC SUPER 27%", size: "3 KG", packing: "Packing", unitPrice: 1400, quantity: 10000 },

  // Granules
  { itemName: "CARBOFURAN 3% G", size: "8 KG", packing: "Packing", unitPrice: 2500, quantity: 10000 },
  { itemName: "FIPRONIL 0.4% G", size: "6 KG", packing: "Packing", unitPrice: 1500, quantity: 10000 },
  { itemName: "PENETHER 3% G (Carbofuran + Phorate)", size: "10 KG", packing: "Packing", unitPrice: 2700, quantity: 10000 },
  { itemName: "RAINBOW (4% G)", size: "9 KG", packing: "Packing", unitPrice: 3000, quantity: 10000 },
  { itemName: "RAINBOW 4% G SPECIAL", size: "9 KG", packing: "Packing", unitPrice: 4500, quantity: 10000 },
  { itemName: "SUPER CARTAP 4% G", size: "9 KG", packing: "Packing", unitPrice: 2100, quantity: 10000 },

  // Nutrients & Large Packing
  { itemName: "AMINO ACID 10%", size: "500 ML", packing: "Bottle", unitPrice: 870, quantity: 10000 },
  { itemName: "AMINO ACID 10%", size: "1 LTR", packing: "Bottle", unitPrice: 1650, quantity: 10000 },
  { itemName: "AMMONIUM SULPHATE (S24% + N21%)", size: "50 KG", packing: "Packing", unitPrice: 4800, quantity: 10000 },
  { itemName: "BLACK GOLD (Humic 10% + Potash 3.5%)", size: "4 LTR", packing: "Bottle", unitPrice: 1650, quantity: 10000 },
  { itemName: "BLACK GOLD (Humic 10% + Potash 3.5%)", size: "20 LTR", packing: "Bottle", unitPrice: 7000, quantity: 10000 },
  { itemName: "BLACK GOLD (Humic Acid)", size: "8 KG", packing: "Packing", unitPrice: 2200, quantity: 10000 },
  { itemName: "BOP (P20% + OR 15%)", size: "50 KG", packing: "Packing", unitPrice: 4500, quantity: 10000 },
  { itemName: "BORAN 5%", size: "500 ML", packing: "Bottle", unitPrice: 1200, quantity: 10000 },
  { itemName: "MURSHID NPK 20:20:20 + TE", size: "1 KG", packing: "Packing", unitPrice: 1500, quantity: 10000 },
  { itemName: "MURSHID NPK 20:20:20 + TE", size: "500 GM", packing: "Packing", unitPrice: 800, quantity: 10000 },
  { itemName: "NP (NEW SUPER)", size: "50 KG", packing: "Packing", unitPrice: 8000, quantity: 10000 },
  { itemName: "NPK 20.20.20", size: "500 GM", packing: "Packing", unitPrice: 750, quantity: 10000 },
  { itemName: "POTASH", size: "1 LTR", packing: "Bottle", unitPrice: 1275, quantity: 10000 },
  { itemName: "POTASH 30%", size: "4 LTR", packing: "Bottle", unitPrice: 2400, quantity: 10000 },
  { itemName: "POWER GROW (15% P - 17% K - 17%)", size: "500 GM", packing: "Packing", unitPrice: 800, quantity: 10000 },
  { itemName: "POWER GROW (15% P - 17% K - 17%)", size: "1 KG", packing: "Packing", unitPrice: 1500, quantity: 10000 },
  { itemName: "S.S.P (Truck Load - 200 Bags)", size: "50 KG", packing: "Packing", unitPrice: 4200, quantity: 10000 },
  { itemName: "SOP (51% + 18%)", size: "25 KG", packing: "Packing", unitPrice: 7000, quantity: 10000 },
  { itemName: "SOP SUPER (50% + 17.5%)", size: "25 KG", packing: "Packing", unitPrice: 13500, quantity: 10000 },
  { itemName: "SULPHUR + NITROGEN", size: "10 KG", packing: "Packing", unitPrice: 8750, quantity: 10000 },

  // Pesticides & Fungicides
  { itemName: "ABBAMECTIN 1.8% EC", size: "500 ML", packing: "Bottle", unitPrice: 1200, quantity: 10000 },
  { itemName: "ACEPHATE 75% SP", size: "250 GM", packing: "Packing", unitPrice: 1150, quantity: 10000 },
  { itemName: "ACETAMIPRID 20% SP", size: "250 GM", packing: "Packing", unitPrice: 1100, quantity: 10000 },
  { itemName: "ACCLAM 26% WDG (Aceta 23.5% + Lembda 2.5%)", size: "250 GM", packing: "Packing", unitPrice: 1300, quantity: 10000 },
  { itemName: "ALPHA CYPERMETHRIN 10% SC", size: "1 LTR", packing: "Bottle", unitPrice: 2200, quantity: 10000 },
  { itemName: "BIFENTHRINE 10% EC", size: "500 ML", packing: "Bottle", unitPrice: 1400, quantity: 10000 },
  { itemName: "CHLORPYRIFOS 48% (W/V) EC", size: "1 LTR", packing: "Bottle", unitPrice: 2650, quantity: 10000 },
  { itemName: "COPER OXICHLORIDE 50% WP", size: "500 GM", packing: "Packing", unitPrice: 2400, quantity: 10000 },
  { itemName: "CYPERMETHRIN 10% EC", size: "1 LTR", packing: "Bottle", unitPrice: 2200, quantity: 10000 },
  { itemName: "CYPER 5% + DIMETHOATE 30% EC (Lazer)", size: "500 ML", packing: "Bottle", unitPrice: 1600, quantity: 10000 },
  { itemName: "CYMOXONIL 8% + MENCOZEB 64% = 72% WP", size: "500 GM", packing: "Packing", unitPrice: 2200, quantity: 10000 },
  { itemName: "DELTA + TRIAZOPHOS 36% EC", size: "1 LTR", packing: "Bottle", unitPrice: 3400, quantity: 10000 },
  { itemName: "DIFENOCONAZOLE 10% WDG", size: "300 GM", packing: "Packing", unitPrice: 1050, quantity: 10000 },
  { itemName: "DIFENOCONAZOLE 25% EC", size: "250 ML", packing: "Bottle", unitPrice: 1350, quantity: 10000 },
  { itemName: "DIAFENTHUORON 50% SC", size: "400 ML", packing: "Bottle", unitPrice: 3400, quantity: 10000 },
  { itemName: "DIAMETHOATE 40% EC", size: "500 ML", packing: "Bottle", unitPrice: 1550, quantity: 10000 },
  { itemName: "EMAMECTIN 5% (W/V) WDG", size: "150 GM", packing: "Packing", unitPrice: 1450, quantity: 10000 },
  { itemName: "EMMAMECTIN 1.9% EC", size: "400 ML", packing: "Bottle", unitPrice: 1300, quantity: 10000 },
  { itemName: "FIPRONIL 5% SC", size: "480 ML", packing: "Bottle", unitPrice: 1875, quantity: 10000 },
  { itemName: "IMIDACLOPRID 25% WP", size: "250 GM", packing: "Packing", unitPrice: 750, quantity: 10000 },
  { itemName: "LAMBDA 2.5% EC", size: "1 LTR", packing: "Bottle", unitPrice: 1550, quantity: 10000 },
  { itemName: "METALAXYL + MENCOZEB (8% + 64% = 72% WP)", size: "500 GM", packing: "Packing", unitPrice: 1400, quantity: 10000 },
  { itemName: "NITEN PYREM 50% WDG", size: "50 GM", packing: "Packing", unitPrice: 1200, quantity: 10000 },
  { itemName: "PROFENOPHOS 50% EC", size: "800 ML", packing: "Bottle", unitPrice: 3500, quantity: 10000 },
  { itemName: "SEGA PEST 3% SC (EMMA 1% + LUFENURON 2%)", size: "400 ML", packing: "Bottle", unitPrice: 1250, quantity: 10000 },
  { itemName: "SHIDDING (LAMBDA 1% + TRIAZO 2%)", size: "1 LTR", packing: "Bottle", unitPrice: 2250, quantity: 10000 },
  { itemName: "SPZ 80% (SUL 70% + PO 8% + ZZ 2%)", size: "1 KG", packing: "Packing", unitPrice: 1400, quantity: 10000 },
  { itemName: "SULPHURE 80% WDG", size: "1 KG", packing: "Packing", unitPrice: 1200, quantity: 10000 },
  { itemName: "TRIAZOPHOS (40% EC)", size: "1 LTR", packing: "Bottle", unitPrice: 3000, quantity: 10000 },
  { itemName: "VALOUR (ABAMECTIN + THIOMETHOXIN 12% SC)", size: "500 ML", packing: "Bottle", unitPrice: 1500, quantity: 10000 }
];

export default function StockPage() {
    const firestore = useFirestore();
    const { toast } = useToast();
    const [itemToDelete, setItemToDelete] = useState<string | null>(null);
    const [isSeeding, setIsSeeding] = useState(false);
    const [isDeletingAll, setIsDeletingAll] = useState(false);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

    const stockItemsQuery = useMemoFirebase(() => {
        if (!firestore) return null;
        return collection(firestore, 'users', 'shared-user', 'stockItems');
    }, [firestore]);

    const { data: stockItems, isLoading: isStockLoading, error } = useCollection<any>(stockItemsQuery);
    
    const handleDelete = () => {
        if (!firestore || !itemToDelete) return;
        const itemDocRef = doc(firestore, 'users', 'shared-user', 'stockItems', itemToDelete);
        deleteDocumentNonBlocking(itemDocRef);
        setItemToDelete(null);
    };

    const handleDeleteAll = async () => {
        if (!firestore || !stockItems) return;
        setIsDeletingAll(true);
        try {
            const batch = writeBatch(firestore);
            stockItems.forEach((item) => {
                const docRef = doc(firestore, 'users', 'shared-user', 'stockItems', item.id);
                batch.delete(docRef);
            });
            await batch.commit();
            toast({
                title: "Inventory Cleared",
                description: "All products have been successfully deleted from the database.",
            });
        } catch (e: any) {
             toast({
                variant: "destructive",
                title: "Error deleting items",
                description: e.message,
            });
        } finally {
            setIsDeletingAll(false);
            setIsDeleteDialogOpen(false);
        }
    };

    const handleSeedData = async () => {
        if (!firestore) return;
        setIsSeeding(true);
        try {
            const batch = writeBatch(firestore);
            const stockRef = collection(firestore, 'users', 'shared-user', 'stockItems');
            
            SEED_PRODUCTS.forEach((product) => {
                const newDocRef = doc(stockRef);
                batch.set(newDocRef, product);
            });

            await batch.commit();
            toast({
                title: "Inventory Seeded!",
                description: `Successfully added ${SEED_PRODUCTS.length} products with 10,000 quantity each.`,
            });
        } catch (e: any) {
            toast({
                variant: "destructive",
                title: "Error seeding data",
                description: e.message,
            });
        } finally {
            setIsSeeding(false);
        }
    };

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

    const statCards = [
        { title: 'Total Items', value: stats.totalItems, icon: Package },
        { title: 'Total Quantity', value: stats.totalQuantity, icon: PackageCheck },
        { title: 'Total Value', value: `Rs ${stats.totalValue.toFixed(2)}`, icon: IndianRupee },
        { title: 'Need Attention', value: stats.needsAttention, icon: AlertTriangle, color: 'text-destructive' },
    ];
    
    const isLoading = isStockLoading;

  return (
    <>
    <AlertDialog open={!!itemToDelete} onOpenChange={(open) => !open && setItemToDelete(null)}>
        <AlertDialogContent>
            <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the item
                from your inventory.
            </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
                Yes, delete it
            </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>

    <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
            <AlertDialogTitle>Delete All Products?</AlertDialogTitle>
            <AlertDialogDescription>
                This will permanently delete all {stockItems?.length} items from your database. This action cannot be undone.
            </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteAll} className="bg-destructive hover:bg-destructive/90">
                {isDeletingAll ? 'Deleting...' : 'Yes, delete everything'}
            </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>


    <div className="flex flex-col gap-8">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-3xl font-bold tracking-tight">
            Stock Management
            </h1>
            <div className="flex flex-wrap items-center gap-2">
                <Button 
                    variant="outline" 
                    onClick={handleSeedData} 
                    disabled={isSeeding || isDeletingAll}
                >
                    {isSeeding ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Database className="mr-2 h-4 w-4" />}
                    Seed Initial Inventory
                </Button>
                {stockItems && stockItems.length > 0 && (
                    <Button 
                        variant="destructive" 
                        onClick={() => setIsDeleteDialogOpen(true)}
                        disabled={isSeeding || isDeletingAll}
                    >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete All Products
                    </Button>
                )}
                <Button asChild>
                    <Link href="/stock/add">
                        <PlusCircle className="mr-2 h-4 w-4" /> Add New Item
                    </Link>
                </Button>
            </div>
        </div>
        <p className="text-muted-foreground">
          Manage your pesticide inventory and stock levels.
        </p>
      </div>
      
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <Card key={card.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
              <card.icon className={`h-5 w-5 text-muted-foreground ${card.color || ''}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{isLoading ? <Loader2 className="h-6 w-6 animate-spin"/> : card.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
            <CardTitle>Stock Items ({stockItems?.length ?? 0})</CardTitle>
        </CardHeader>
        <CardContent>
            {isLoading && (
                 <div className="text-center py-16">
                    <Loader2 className="mx-auto h-12 w-12 animate-spin text-primary" />
                    <p className="mt-4 text-muted-foreground">Loading stock items...</p>
                 </div>
            )}
            {!isLoading && error && (
                <div className="text-center py-16 text-destructive">
                    <AlertTriangle className="mx-auto h-12 w-12" />
                    <h3 className="mt-4 text-lg font-semibold">Error loading data</h3>
                    <p className="mt-1 text-sm">{error.message}</p>
                </div>
            )}
            {!isLoading && !error && stockItems && stockItems.length > 0 ? (
                 <div className="relative w-full overflow-auto">
                 <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Item Name</TableHead>
                            <TableHead>Packing</TableHead>
                            <TableHead>Size</TableHead>
                            <TableHead className="text-right">Quantity</TableHead>
                            <TableHead className="text-right">Unit Price</TableHead>
                            <TableHead className="text-right">Stock Value</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {stockItems.map(item => (
                            <TableRow key={item.id}>
                                <TableCell className="font-medium">{item.itemName}</TableCell>
                                <TableCell>{item.packing}</TableCell>
                                <TableCell>{item.size}</TableCell>
                                <TableCell className="text-right">{item.quantity}</TableCell>
                                <TableCell className="text-right">Rs {item.unitPrice.toFixed(2)}</TableCell>
                                <TableCell className="text-right">Rs {(item.quantity * item.unitPrice).toFixed(2)}</TableCell>
                                <TableCell>
                                    <Badge variant={item.quantity >= 100 ? 'default' : item.quantity > 0 ? 'secondary' : 'destructive'}>
                                        {item.quantity >= 100 ? 'In Stock' : item.quantity > 0 ? 'Low Stock' : 'Out of Stock'}
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-right">
                                    <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                                        <Link href={`/stock/edit/${item.id}`}>
                                            <Pencil className="h-4 w-4"/>
                                        </Link>
                                    </Button>
                                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setItemToDelete(item.id)}>
                                        <Trash2 className="h-4 w-4 text-destructive"/>
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                 </Table>
                 </div>
            ) : !isLoading && (
                <div className="text-center py-16">
                    <Package className="mx-auto h-12 w-12 text-muted-foreground" />
                    <h3 className="mt-4 text-lg font-semibold">No Stock Items Found</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                        You haven't added any stock items yet.
                    </p>
                    <div className="mt-6">
                        <Button asChild>
                            <Link href="/stock/add">
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Add Your First Item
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
