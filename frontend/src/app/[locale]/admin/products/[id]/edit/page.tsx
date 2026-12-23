'use client';

import { useParams } from 'next/navigation';
import { ManageProducts } from '../../ManageProducts';

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();

  return <ManageProducts key={id} formMode="edit" productId={id} />;
}
