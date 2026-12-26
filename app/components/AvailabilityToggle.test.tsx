import React, { act } from 'react';
import { mount } from 'enzyme';
import AvailabilityToggle from './AvailabilityToggle';
import { AvailabilityProvider, useAvailability } from '../context/AvailabilityContext';
import { TEXT } from '../constants';
import { flush, mockFetch } from '../../testUtils';

type Availability = ReturnType<typeof useAvailability>;

async function mountInManagement(slug: string, title: string, available: boolean) {
  mockFetch({
    '/api/availability': { json: { availability: { [slug]: available } } },
    '/api/auth/me': { json: { user: { role: 'shopkeeper' } } },
  });

  let api: Availability | null = null;
  function Probe() {
    api = useAvailability();
    return null;
  }

  const wrapper = mount(
    <AvailabilityProvider>
      <Probe />
      <AvailabilityToggle slug={slug} title={title} />
    </AvailabilityProvider>,
  );
  await flush();
  await act(async () => {
    await api!.toggleAvailabilityManagement();
  });
  wrapper.update();
  return wrapper;
}

describe('AvailabilityToggle', () => {
  afterEach(() => jest.restoreAllMocks());

  it('renders nothing when not in management mode', async () => {
    mockFetch({ '/api/availability': { json: { availability: { dosa: true } } } });
    const wrapper = mount(
      <AvailabilityProvider>
        <AvailabilityToggle slug="dosa" title="Dosa" />
      </AvailabilityProvider>,
    );
    await flush();
    expect(wrapper.find('button')).toHaveLength(0);
  });

  it('renders a checked switch when the item is available', async () => {
    const wrapper = await mountInManagement('dosa', 'Dosa', true);
    const toggle = wrapper.find('button[role="switch"]');
    expect(toggle).toHaveLength(1);
    expect(toggle.prop('aria-checked')).toBe(true);
    expect(toggle.prop('aria-label')).toBe(TEXT.availability.label('Dosa'));
    expect(toggle.prop('type')).toBe('button');
  });

  it('renders an unchecked switch when the item is unavailable', async () => {
    const wrapper = await mountInManagement('dosa', 'Dosa', false);
    const toggle = wrapper.find('button[role="switch"]');
    expect(toggle.prop('aria-checked')).toBe(false);
  });

  it('calls toggleAvailability when clicked', async () => {
    const wrapper = await mountInManagement('dosa', 'Dosa', true);
    const fetchMock = (global as unknown as { fetch: jest.Mock }).fetch;
    fetchMock.mockClear();
    const onClick = wrapper.find('button[role="switch"]').prop('onClick') as () => void;
    await act(async () => {
      onClick();
    });
    const patchCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH');
    expect(patchCall).toBeTruthy();
  });
});
