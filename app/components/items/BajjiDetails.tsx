import ProductDetails from '../ProductDetails';
import { PRODUCTS_BY_SLUG } from '../../config/products';

export default function BajjiDetails() {
  return <ProductDetails product={PRODUCTS_BY_SLUG.bajji} />;
}
