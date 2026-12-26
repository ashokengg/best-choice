import React from 'react';
import { mount } from 'enzyme';
import ProductDetails from './ProductDetails';
import { CartProvider } from '../context/CartContext';
import { AvailabilityProvider } from '../context/AvailabilityContext';
import { FavoritesProvider } from '../context/FavoritesContext';
import { AccountRoleProvider } from '../context/AccountRoleContext';
import { PRODUCTS_BY_SLUG, type Product } from '../config/products';
import { TEXT } from '../constants';
import { collectText, flush, mockFetch } from '../../testUtils';
import { resetRouter, router, setPathname } from '../../__mocks__/nextNavigationMock';

function mountDetails(product: Product) {
  return mount(
    <AvailabilityProvider>
      <CartProvider>
        <FavoritesProvider>
          <AccountRoleProvider>
            <ProductDetails product={product} />
          </AccountRoleProvider>
        </FavoritesProvider>
      </CartProvider>
    </AvailabilityProvider>,
  );
}

describe('ProductDetails', () => {
  beforeEach(() => {
    resetRouter();
    setPathname('/dosa');
    window.localStorage.clear();
    mockFetch({
      '/api/availability': { json: { availability: { dosa: true } } },
      '/api/auth/me': { json: { user: { role: 'customer' } } },
    });
  });

  it('renders product title in uppercase, price, description and details', async () => {
    const product = PRODUCTS_BY_SLUG.dosa;
    const wrapper = mountDetails(product);
    await flush();
    wrapper.update();

    expect(wrapper.find('h1').prop('children')).toBe(product.title.toUpperCase());
    expect(wrapper.find('img').prop('alt')).toBe(product.title);
    expect(wrapper.find('ul').find('li')).toHaveLength(product.details!.length);
    const priceNode = wrapper.find('p').filterWhere((n) => collectText(n) === `${TEXT.money.symbol}${product.price}`);
    expect(priceNode.length).toBeGreaterThan(0);
  });

  it('falls back to tagline when detailDescription and description are missing', async () => {
    const product = PRODUCTS_BY_SLUG.idli;
    const wrapper = mountDetails(product);
    await flush();
    wrapper.update();
    const description = wrapper.find('article').find('p').findWhere((n) => n.prop('children') === product.tagline);
    expect(description.length).toBeGreaterThan(0);
  });

  it('calls router.back when the Back button is clicked', async () => {
    const wrapper = mountDetails(PRODUCTS_BY_SLUG.bonda);
    await flush();
    wrapper.update();
    const back = wrapper.find('button').filterWhere((n) => n.prop('children') === TEXT.common.back);
    expect(back).toHaveLength(1);
    (back.prop('onClick') as () => void)();
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
