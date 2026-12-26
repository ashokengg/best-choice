import React, { act } from 'react';
import { mount } from 'enzyme';
import SankrantiAnimation from './SankrantiAnimation';
import { TEXT } from '../constants';
import { flush, mockFetch } from '../../testUtils';
import { resetRouter, setPathname } from '../../__mocks__/nextNavigationMock';

describe('SankrantiAnimation', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetRouter();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('renders nothing when the setting is disabled', async () => {
    setPathname('/');
    mockFetch({ '/api/festival-animation': { json: { enabled: false } } });
    const wrapper = mount(<SankrantiAnimation />);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    wrapper.update();
    expect(wrapper.find('[role="status"]')).toHaveLength(0);
  });

  it('shows the celebration on the home page when enabled and hides after 5.2s', async () => {
    setPathname('/');
    mockFetch({ '/api/festival-animation': { json: { enabled: true } } });
    const wrapper = mount(<SankrantiAnimation />);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    act(() => {
      jest.advanceTimersByTime(50);
    });
    wrapper.update();
    expect(wrapper.find('[role="status"]').length).toBe(1);
    expect(wrapper.find('[role="status"]').prop('aria-label')).toBe(
      TEXT.festival.celebrationLabel,
    );

    act(() => {
      jest.advanceTimersByTime(5200);
    });
    wrapper.update();
    expect(wrapper.find('[role="status"]')).toHaveLength(0);
  });

  it('does not show the celebration on non-home pages', async () => {
    setPathname('/about');
    mockFetch({ '/api/festival-animation': { json: { enabled: true } } });
    const wrapper = mount(<SankrantiAnimation />);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    act(() => {
      jest.advanceTimersByTime(50);
    });
    wrapper.update();
    expect(wrapper.find('[role="status"]')).toHaveLength(0);
  });

  it('reacts to the festival-animation-change custom event', async () => {
    setPathname('/');
    mockFetch({ '/api/festival-animation': { json: { enabled: false } } });
    const wrapper = mount(<SankrantiAnimation />);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    act(() => {
      window.dispatchEvent(new CustomEvent('festival-animation-change', { detail: true }));
    });
    act(() => {
      jest.advanceTimersByTime(50);
    });
    wrapper.update();
    expect(wrapper.find('[role="status"]').length).toBe(1);
  });

  it('logs errors for failed or invalid responses', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    setPathname('/');
    mockFetch({ '/api/festival-animation': { ok: false, status: 500, json: { error: 'x' } } });
    mount(<SankrantiAnimation />);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(consoleError).toHaveBeenCalled();

    mockFetch({ '/api/festival-animation': { json: { enabled: 'yes' } } });
    mount(<SankrantiAnimation />);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(consoleError).toHaveBeenCalledTimes(2);
  });
});
