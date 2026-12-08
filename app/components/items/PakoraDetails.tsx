import ProductDetails from '../ProductDetails';
import { PRODUCTS_BY_SLUG } from '../../config/products';

export default function PakoraDetails() {
  return <ProductDetails product={PRODUCTS_BY_SLUG.pakora} />;
}
