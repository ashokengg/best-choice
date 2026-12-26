import React, { act } from 'react';
import { mount } from 'enzyme';
import OtpPopup from './otpPopup';
import { TEXT } from '../constants';
import { findButton } from '../../testUtils';

describe('OtpPopup', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('renders the dialog and closes on Cancel', () => {
    const onClose = jest.fn();
    const wrapper = mount(<OtpPopup onClose={onClose} />);
    expect(document.body.textContent).toContain(TEXT.otp.enter);

    const cancel = findButton(wrapper, TEXT.otp.cancel);
    expect(cancel).toHaveLength(1);
    (cancel.prop('onClick') as () => void)();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows an error for an invalid OTP and does not close', () => {
    const onClose = jest.fn();
    const consoleLog = jest.spyOn(console, 'log').mockImplementation(() => {});
    const wrapper = mount(<OtpPopup onClose={onClose} />);

    const verify = findButton(wrapper, TEXT.otp.verify);
    act(() => {
      (verify.prop('onClick') as () => void)();
    });
    wrapper.update();
    expect(onClose).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain(TEXT.otp.invalid);
    consoleLog.mockRestore();
  });

  it('accepts a valid 6-digit OTP and closes', () => {
    const onClose = jest.fn();
    const consoleLog = jest.spyOn(console, 'log').mockImplementation(() => {});
    const wrapper = mount(<OtpPopup onClose={onClose} />);

    const input = wrapper.find('input');
    act(() => {
      (input.prop('onChange') as (e: unknown) => void)({ target: { value: '123456' } });
    });
    wrapper.update();
    const verify = findButton(wrapper, TEXT.otp.verify);
    act(() => {
      (verify.prop('onClick') as () => void)();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(consoleLog).toHaveBeenCalledWith('OTP verified:', '123456');
    consoleLog.mockRestore();
  });
});
