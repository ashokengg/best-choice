import mongoose from 'mongoose';
import { ORDER_STATUSES } from '@/app/constants';

describe('models/Order', () => {
  beforeAll(() => {
    mongoose.deleteModel(/Order/);
  });

  it('registers the Order schema with expected paths and enums', () => {
    const Order = require('./Order').default;
    const schema = Order.schema;

    expect(schema.path('userId').options.required).toBe(true);
    expect(schema.path('customerName').options.required).toBe(true);
    expect(schema.path('mobile').options.required).toBe(true);
    expect(schema.path('total').options.required).toBe(true);
    expect(schema.path('transactionId').options.required).toBe(true);
    expect(schema.path('screenshot').options.required).toBe(true);
    expect(schema.path('screenshot').options.select).toBe(false);
    expect(schema.path('screenshotContentType').options.required).toBe(true);
    expect(schema.path('paymentStatus').options.default).toBe(ORDER_STATUSES.paymentPending);
    expect(schema.path('orderStatus').options.default).toBe(ORDER_STATUSES.paymentPending);
    expect(schema.path('paymentMethod').options.enum).toEqual(['upi', 'bank']);
    expect(schema.path('paymentMethod').options.default).toBe('upi');
    expect(schema.path('paymentStatus').options.enum).toEqual([
      ORDER_STATUSES.paymentPending,
      ORDER_STATUSES.paymentVerified,
      ORDER_STATUSES.paymentRejected,
    ]);
  });

  it('validates a complete order', async () => {
    const Order = require('./Order').default;
    const doc = new Order({
      userId: new mongoose.Types.ObjectId(),
      customerName: 'Ada Lovelace',
      mobile: '9876543210',
      items: [
        { slug: 'dosa', title: 'Dosa', price: 60, quantity: 2, img: '/images/dosa-photo.jpg' },
      ],
      total: 140,
      transactionId: 'TX123',
      screenshot: Buffer.from('img'),
      screenshotContentType: 'image/png',
    });
    await expect(doc.validate()).resolves.toBeUndefined();
    expect(doc.paymentStatus).toBe(ORDER_STATUSES.paymentPending);
    expect(doc.orderStatus).toBe(ORDER_STATUSES.paymentPending);
    expect(doc.paymentMethod).toBe('upi');
  });

  it('accepts the bank payment method', async () => {
    const Order = require('./Order').default;
    const doc = new Order({
      userId: new mongoose.Types.ObjectId(),
      customerName: 'Ada Lovelace',
      mobile: '9876543210',
      items: [],
      total: 140,
      paymentMethod: 'bank',
      transactionId: 'TX123',
      screenshot: Buffer.from('img'),
      screenshotContentType: 'image/png',
    });
    await expect(doc.validate()).resolves.toBeUndefined();
    expect(doc.paymentMethod).toBe('bank');
  });

  it('rejects invalid statuses', async () => {
    const Order = require('./Order').default;
    const doc = new Order({
      userId: new mongoose.Types.ObjectId(),
      customerName: 'Ada',
      mobile: '9876543210',
      items: [],
      total: 100,
      transactionId: 'TX',
      screenshot: Buffer.from('img'),
      screenshotContentType: 'image/png',
      paymentStatus: 'Bogus',
      orderStatus: 'Bogus',
    });
    const errors = doc.validateSync()?.errors;
    expect(errors?.paymentStatus).toBeDefined();
    expect(errors?.orderStatus).toBeDefined();
  });
});
