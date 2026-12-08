import ProductDetails from '../ProductDetails';
import { PRODUCTS_BY_SLUG } from '../../config/products';

export default function UpmaDetails() {
  return <ProductDetails product={PRODUCTS_BY_SLUG.upma} />;
}
