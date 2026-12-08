import ProductDetails from '../ProductDetails';
import { PRODUCTS_BY_SLUG } from '../../config/products';

export default function DosaDetails() {
  return <ProductDetails product={PRODUCTS_BY_SLUG.dosa} />;
}
