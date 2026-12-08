import ProductDetails from '../ProductDetails';
import { PRODUCTS_BY_SLUG } from '../../config/products';

export default function SamosaDetails() {
  return <ProductDetails product={PRODUCTS_BY_SLUG.samosa} />;
}
