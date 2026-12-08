import ProductDetails from '../ProductDetails';
import { PRODUCTS_BY_SLUG } from '../../config/products';

export default function SevPuriDetails() {
  return <ProductDetails product={PRODUCTS_BY_SLUG['sev-puri']} />;
}
