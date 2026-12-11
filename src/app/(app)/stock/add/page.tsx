'use client';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, CheckCircle, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { useFirestore, addDocumentNonBlocking } from '@/firebase';
import { collection } from 'firebase/firestore';

export default function AddStockItemPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [packing, setPacking] = useState('Bottle');
  const firestore = useFirestore();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!firestore) {
        toast({ variant: 'destructive', title: 'Error', description: 'Database not connected.' });
        return;
    }
    setIsLoading(true);

    const formData = new FormData(e.currentTarget);
    const newItem = {
        itemName: formData.get('item-name') as string,
        packing: packing,
        size: formData.get('size') as string,
        quantity: Number(formData.get('quantity')),
        unitPrice: Number(formData.get('unit-price')),
    };

    const stockItemsCollection = collection(firestore, 'users', 'shared-user', 'stockItems');
    addDocumentNonBlocking(stockItemsCollection, newItem);

    toast({
        title: 'Item Added Successfully',
        description: `${newItem.itemName} has been added to your inventory.`,
        action: (
          <div className="p-2 bg-green-500 text-white rounded-full">
            <CheckCircle className="h-5 w-5" />
          </div>
        ),
    });
    router.push('/stock');
  };

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/stock">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Stock
          </Link>
        </Button>
      </div>
      <Card className="max-w-3xl mx-auto w-full">
        <CardHeader>
          <CardTitle>Add New Item</CardTitle>
          <CardDescription>
            Add a new pesticide to your inventory.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="item-name">Item Name *</Label>
                  <Input name="item-name" id="item-name" placeholder="e.g., Herbicide Pro" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="packing">Packing</Label>
                  <Select onValueChange={setPacking} defaultValue={packing}>
                    <SelectTrigger id="packing">
                      <SelectValue placeholder="Select Packing" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Bottle">Bottle</SelectItem>
                      <SelectItem value="Packing">Packing</SelectItem>
                      <SelectItem value="Box">Box</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="size">Size</Label>
                <Input name="size" id="size" placeholder="e.g., 1" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="quantity">Quantity *</Label>
                <Input name="quantity" id="quantity" type="number" placeholder="Enter quantity" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="unit-price">Unit Price (Rs) *</Label>
                <Input name="unit-price" id="unit-price" type="number" step="0.01" placeholder="Enter unit price" required />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" type="button" onClick={() => router.back()}>Cancel</Button>
                <Button type="submit" disabled={isLoading}>
                    {isLoading ? <Loader2 className="animate-spin" /> : 'Save Item'}
                </Button>
            </div>
          </CardContent>
        </form>
      </Card>
    </div>
  );
}
