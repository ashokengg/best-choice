import ProductDetails from '../ProductDetails';
import { PRODUCTS_BY_SLUG } from '../../config/products';

export default function MasalaVadaDetails() {
  return <ProductDetails product={PRODUCTS_BY_SLUG['masala-vada']} />;
}
