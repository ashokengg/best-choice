import { notFound } from 'next/navigation';
import { PRODUCTS_BY_SLUG } from '../config/products';
import ItemDetails from '../components/items/ItemDetails';

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = PRODUCTS_BY_SLUG[slug];
  if (!product) notFound();

  return <ItemDetails slug={slug} />;
}
