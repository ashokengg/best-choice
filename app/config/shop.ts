import { TEXT } from '../constants';

export const SHOP_NAME = TEXT.app.name;
export type PaymentMethod = 'upi' | 'bank';

export const SHOP_PAYMENT_ACCOUNT_NAME = 'Ashok kadimi';
export const SHOP_CREDIT_LIMIT = 2000;
export const SHOP_UPI_ID = 'ak.albert@ybl';
export const SHOP_BANK_ACCOUNT_NUMBER = '15732872378746';
export const SHOP_BANK_IFSC_CODE = 'UB8789877';
export const SHOPKEEPER_MOBILE = '';
export const DELIVERY_FEE = 20;
export const SHOP_LOCATION = {
  latitude: 14.327654,
  longitude: 79.89926,
} as const;

/** Where new order details are delivered. */
export const ORDER_NOTIFICATION_EMAIL = 'ashokengg98@gmail.com';
export const ORDER_NOTIFICATION_WHATSAPP = '9666216153';
