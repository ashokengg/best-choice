import React, { act } from 'react';
import { mount } from 'enzyme';
import TopBanner from './TopBanner';
import { TEXT } from '../constants';
import { collectText } from '../../testUtils';
import { resetRouter, setPathname } from '../../__mocks__/nextNavigationMock';

describe('TopBanner', () => {
  beforeEach(() => {
    resetRouter();
  });

  it('renders the English announcement by default', () => {
    setPathname('/');
    const wrapper = mount(<TopBanner />);
    expect(wrapper.find('aside').prop('lang')).toBe('en');
    const text = collectText(wrapper);
    expect(text).toContain(TEXT.banner.titleEn);
    expect(text).toContain(TEXT.banner.messageEn);
  });

  it('switches to Telugu and back with the translate button', () => {
    setPathname('/');
    const wrapper = mount(<TopBanner />);
    const toggle = () => wrapper.find('button[aria-pressed]');
    expect(collectText(wrapper)).toContain(TEXT.banner.translateToTelugu);

    act(() => {
      (toggle().props() as { onClick: () => void }).onClick();
    });
    wrapper.update();
    expect(wrapper.find('aside').prop('lang')).toBe('te');
    const teluguText = collectText(wrapper);
    expect(teluguText).toContain(TEXT.banner.titleTe);
    expect(teluguText).toContain(TEXT.banner.messageTe);
    expect(teluguText).toContain(TEXT.banner.translateToEnglish);

    act(() => {
      (toggle().props() as { onClick: () => void }).onClick();
    });
    wrapper.update();
    expect(wrapper.find('aside').prop('lang')).toBe('en');
    expect(collectText(wrapper)).toContain(TEXT.banner.titleEn);
  });

  it('hides the banner on Get Together pages', () => {
    setPathname('/get-together');
    const wrapper = mount(<TopBanner />);
    expect(wrapper.find('aside')).toHaveLength(0);
  });

  it('hides the banner on nested Get Together pages', () => {
    setPathname('/get-together/memories/abc');
    const wrapper = mount(<TopBanner />);
    expect(wrapper.find('aside')).toHaveLength(0);
  });

  it('hides the banner when dismissed', () => {
    setPathname('/');
    const wrapper = mount(<TopBanner />);
    const dismiss = wrapper.find('button[aria-label]');
    expect(dismiss).toHaveLength(1);
    act(() => {
      (dismiss.props() as { onClick: () => void }).onClick();
    });
    wrapper.update();
    expect(wrapper.find('aside')).toHaveLength(0);
  });
});
