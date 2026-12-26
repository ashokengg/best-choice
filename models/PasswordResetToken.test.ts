import mongoose from 'mongoose';

describe('models/PasswordResetToken', () => {
  beforeAll(() => {
    mongoose.deleteModel(/PasswordResetToken/);
  });

  it('registers the PasswordResetToken schema', () => {
    const PasswordResetToken = require('./PasswordResetToken').default;
    const schema = PasswordResetToken.schema;

    expect(schema.path('userId').options.required).toBe(true);
    expect(schema.path('userId').options.unique).toBe(true);
    expect(schema.path('tokenHash').options.required).toBe(true);
    expect(schema.path('tokenHash').options.unique).toBe(true);
    expect(schema.path('expiresAt').options.required).toBe(true);
    expect(schema.path('requestedAt').options.required).toBe(true);
  });

  it('validates a complete token document', async () => {
    const PasswordResetToken = require('./PasswordResetToken').default;
    const doc = new PasswordResetToken({
      userId: new mongoose.Types.ObjectId(),
      tokenHash: 'hash',
      expiresAt: new Date(Date.now() + 60000),
      requestedAt: new Date(),
    });
    await expect(doc.validate()).resolves.toBeUndefined();
  });

  it('rejects a document missing required fields', () => {
    const PasswordResetToken = require('./PasswordResetToken').default;
    const doc = new PasswordResetToken({});
    const errors = doc.validateSync()?.errors;
    expect(errors?.userId).toBeDefined();
    expect(errors?.tokenHash).toBeDefined();
    expect(errors?.expiresAt).toBeDefined();
    expect(errors?.requestedAt).toBeDefined();
  });
});
