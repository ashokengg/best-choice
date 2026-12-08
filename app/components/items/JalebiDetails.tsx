import ProductDetails from '../ProductDetails';
import { PRODUCTS_BY_SLUG } from '../../config/products';

export default function JalebiDetails() {
  return <ProductDetails product={PRODUCTS_BY_SLUG.jalebi} />;
}
