import React from 'react';
import { mount } from 'enzyme';
import BackButton from './BackButton';
import { resetRouter, setPathname } from '../../__mocks__/nextNavigationMock';
import { useRouter } from 'next/navigation';

describe('BackButton', () => {
  beforeEach(() => {
    resetRouter();
  });

  it('renders a back button on non-home routes', () => {
    setPathname('/some-page');
    const wrapper = mount(<BackButton />);
    const button = wrapper.find('button');
    expect(button).toHaveLength(1);
    expect(button.prop('aria-label')).toBe('Go back');
    expect(button.prop('title')).toBe('Go back');
    expect(button.prop('type')).toBe('button');
  });

  it('calls router.back when clicked', () => {
    setPathname('/some-page');
    const wrapper = mount(<BackButton />);
    wrapper.find('button').prop('onClick')!({} as never);
    expect(useRouter().back).toHaveBeenCalledTimes(1);
  });

  it('renders nothing on the home page', () => {
    setPathname('/');
    const wrapper = mount(<BackButton />);
    expect(wrapper.find('button')).toHaveLength(0);
    expect(wrapper.isEmptyRender()).toBe(true);
  });
});
