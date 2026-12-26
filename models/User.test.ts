import mongoose from 'mongoose';

describe('models/User', () => {
  beforeAll(() => {
    mongoose.deleteModel(/User/);
  });

  it('registers the User model with expected schema paths and validation', async () => {
    const User = require('./User').default;
    const schema = User.schema;

    expect(schema.path('firstName').options.required).toBe(true);
    expect(schema.path('lastName').options.required).toBe(true);
    expect(schema.path('name').options.required).toBe(true);
    expect(schema.path('phone').options.required).toBe(true);
    expect(schema.path('passwordHash').options.required).toBe(true);
    expect(schema.path('passwordHash').options.select).toBe(false);
    expect(schema.path('email').options.required).toBe(false);
    expect(schema.path('email').options.unique).toBe(true);
    expect(schema.path('email').options.sparse).toBe(true);
    expect(schema.path('email').options.lowercase).toBe(true);
    expect(schema.path('role').options.enum).toEqual(['customer', 'shopkeeper', 'admin']);
    expect(schema.path('role').options.default).toBe('customer');
    expect(schema.path('firstName').options.maxlength).toBe(50);
    expect(schema.path('lastName').options.maxlength).toBe(50);
    expect(schema.path('name').options.maxlength).toBe(101);
  });

  it('validates a valid user document', async () => {
    const User = require('./User').default;
    const doc = new User({
      firstName: 'Ada',
      lastName: 'Lovelace',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '9876543210',
      passwordHash: 'hash',
    });
    await expect(doc.validate()).resolves.toBeUndefined();
    expect(doc.role).toBe('customer');
  });

  it('promotes the default admin email to admin on validation', async () => {
    const User = require('./User').default;
    const doc = new User({
      firstName: 'Admin',
      lastName: 'User',
      name: 'Admin User',
      email: 'asokengg98@gmail.com',
      phone: '9876543211',
      passwordHash: 'hash',
      role: 'customer',
    });
    await expect(doc.validate()).resolves.toBeUndefined();
    expect(doc.role).toBe('admin');
  });

  it('requires the first name, last name, name, phone and passwordHash', async () => {
    const User = require('./User').default;
    const doc = new User({});
    await expect(doc.validate()).rejects.toThrow();
    const errors = doc.validateSync()?.errors;
    expect(errors?.firstName).toBeDefined();
    expect(errors?.lastName).toBeDefined();
    expect(errors?.name).toBeDefined();
    expect(errors?.phone).toBeDefined();
    expect(errors?.passwordHash).toBeDefined();
  });
});
