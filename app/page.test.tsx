import React, { act } from 'react';
import { mount } from 'enzyme';

jest.mock('framer-motion', () => {
  const ReactLib = require('react');
  const component = (tag: string) =>
    function MotionComponent(props: Record<string, unknown>) {
      const { variants, initial, animate, whileHover, whileTap, transition, ...rest } = props;
      return ReactLib.createElement(tag, rest);
    };
  const motion = new Proxy({}, { get: (_target, tag: string) => component(tag) });
  return { motion, __esModule: true };
});

import SnackCards from './page';
import { SearchProvider, useSearch } from './components/searchBar';
import { CartProvider } from './context/CartContext';
import { AvailabilityProvider } from './context/AvailabilityContext';
import { FavoritesProvider } from './context/FavoritesContext';
import { AccountRoleProvider } from './context/AccountRoleContext';
import { MENU_PRODUCTS } from './config/products';
import { TEXT } from './constants';
import { collectText, flush, mockFetch } from '../testUtils';
import { resetRouter, setPathname } from '../__mocks__/nextNavigationMock';

function renderPage(probeRef?: { api: ReturnType<typeof useSearch> | null }) {
  function Probe() {
    if (probeRef) probeRef.api = useSearch();
    return null;
  }
  return mount(
    <AvailabilityProvider>
      <CartProvider>
        <FavoritesProvider>
          <AccountRoleProvider>
            <SearchProvider>
              <Probe />
              <SnackCards />
            </SearchProvider>
          </AccountRoleProvider>
        </FavoritesProvider>
      </CartProvider>
    </AvailabilityProvider>,
  );
}

describe('app/page (SnackCards)', () => {
  beforeEach(() => {
    resetRouter();
    setPathname('/');
    window.localStorage.clear();
    mockFetch({
      '/api/availability': { json: { availability: { dosa: true } } },
      '/api/auth/me': { json: { user: { role: 'customer' } } },
    });
  });

  it('renders the hero and the full menu grid', async () => {
    const wrapper = renderPage();
    await flush();
    wrapper.update();

    expect(wrapper.find('#home-title').prop('children')).toBe(TEXT.home.heading);
    expect(wrapper.find('article')).toHaveLength(MENU_PRODUCTS.length);
    expect(wrapper.find('#menu-heading').prop('children')).toBe(TEXT.home.menuHeading);
    expect(collectText(wrapper)).toContain(`${MENU_PRODUCTS.length} items`);
  });

  it('filters items by the search term and shows a no-results message', async () => {
    const probe: { api: ReturnType<typeof useSearch> | null } = { api: null };
    const wrapper = renderPage(probe);
    await flush();
    wrapper.update();

    act(() => {
      probe.api!.setSearchTerm('dosa');
    });
    wrapper.update();
    expect(wrapper.find('article')).toHaveLength(1);
    expect(collectText(wrapper.find('article h3'))).toBe('Dosa');

    act(() => {
      probe.api!.setSearchTerm('zzzz');
    });
    wrapper.update();
    expect(wrapper.find('article')).toHaveLength(0);
    expect(collectText(wrapper)).toContain('No menu items match');
  });

  it('shows the favourites link for customers', async () => {
    const wrapper = renderPage();
    await flush();
    wrapper.update();
    const favoriteLinks = wrapper.find('a').filterWhere((a) => a.prop('href') === '/favorites');
    expect(favoriteLinks.length).toBeGreaterThan(0);
    expect(collectText(favoriteLinks.at(0))).toContain(TEXT.home.favoritesLink);
  });

  it('renders each product card with price and info link', async () => {
    const wrapper = renderPage();
    await flush();
    wrapper.update();

    const first = MENU_PRODUCTS[0];
    const card = wrapper.find('article').at(0);
    expect(collectText(card.find('h3'))).toBe(first.title);
    expect(collectText(card)).toContain(`${TEXT.money.symbol}${first.price}`);
    const infoLink = card.find('a');
    expect(infoLink.prop('href')).toBe(`/${first.slug}`);
    expect(infoLink.prop('aria-label')).toBe(TEXT.home.productInfo(first.title));
  });
});
