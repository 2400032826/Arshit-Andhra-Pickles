import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import request from 'supertest';
import nodemailer from 'nodemailer';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app';
import { connectDB, disconnectDB } from '../config/db';
import { buildOriginLists, env, normalizeOrigin, parseOrigins } from '../config/env';
import { seedDefaults } from '../scripts/seedData';
import { emailService } from '../services/emailService';
import { OtpToken } from '../models/OtpToken';
import { Customer } from '../models/Customer';
import { Product } from '../models/Product';
import { CustomizationOption } from '../models/CustomizationOption';

let mongoServer: MongoMemoryServer;
const app = createApp();

let lastCapturedOtp = '';
const otpSpy = vi
  .spyOn(emailService, 'sendOtpEmail')
  .mockImplementation(async ({ otp }) => {
    lastCapturedOtp = otp;
  });

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
  await seedDefaults({
    email: 'owner@arshitpickles.test',
    password: 'TestPassword@123',
    name: 'Test Owner',
  });
});

afterAll(async () => {
  otpSpy.mockRestore();
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Sri Arshith Andhra Pickles Backend API (OTP Auth, Orders Fix, No Demo Data, Admin)', () => {
  let adminCookie = '';
  let customerCookie = '';
  let secondCustomerCookie = '';
  let categoryId = '';
  let activeProductId = '';
  let inactiveProductId = '';
  let spiceOptionId = '';
  let oilOptionId = '';
  let createdOrderNumber = '';
  let createdOrderId = '';

  it('seeds zero demo products/offers/testimonials and only defaults', async () => {
    const [settingsRes, catRes, prodRes, custRes] = await Promise.all([
      request(app).get('/api/storefront/settings'),
      request(app).get('/api/categories'),
      request(app).get('/api/products'),
      request(app).get('/api/customizations/active'),
    ]);

    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.whatsappNumber).toBe('8884479045');
    expect(settingsRes.body.testimonials).toEqual([]);
    expect(settingsRes.body.banners).toEqual([]);
    expect(settingsRes.body.trustClaims).toEqual([]);

    expect(catRes.status).toBe(200);
    expect(catRes.body.categories.length).toBe(9);
    categoryId = catRes.body.categories[0]._id;

    expect(prodRes.status).toBe(200);
    expect(prodRes.body.products).toEqual([]); // No demo products!

    const spice = custRes.body.customizations.find((c: { key: string }) => c.key === 'spice-level');
    const oil = custRes.body.customizations.find((c: { key: string }) => c.key === 'oil-preference');
    expect(spice).toBeDefined();
    expect(oil).toBeDefined();
    spiceOptionId = spice._id;
    oilOptionId = oil._id;
  });

  it('logs in admin, creates active & inactive products, and enforces lockout after 5 bad attempts', async () => {
    const unknownAdminRes = await request(app)
      .post('/api/admin/login')
      .send({ email: 'nonexistent@arshitpickles.test', password: 'TestPassword@123' });
    expect(unknownAdminRes.status).toBe(401);

    const loginRes = await request(app)
      .post('/api/admin/login')
      .send({ email: 'owner@arshitpickles.test', password: 'TestPassword@123' });
    expect(loginRes.status).toBe(200);
    adminCookie = loginRes.headers['set-cookie'][0];
    expect(adminCookie).toContain('HttpOnly');

    // Admin /api/admin/me works via httpOnly cookie and Bearer fallback (for browsers blocking cross-site cookies)
    const adminToken = loginRes.body.token as string;
    expect(adminToken).toBeTruthy();
    const adminMeCookie = await request(app).get('/api/admin/me').set('Cookie', adminCookie);
    expect(adminMeCookie.status).toBe(200);
    const adminMeBearer = await request(app)
      .get('/api/admin/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminMeBearer.status).toBe(200);
    expect(adminMeBearer.body.admin.email).toBe('owner@arshitpickles.test');

    // Create active product
    const prodRes = await request(app)
      .post('/api/admin/products')
      .set('Cookie', adminCookie)
      .send({
        name: 'Authentic Mango Avakai',
        category: categoryId,
        foodType: 'VEG',
        shortDescription: 'Traditional homemade Andhra mango pickle.',
        description: 'Crafted with raw mangoes, mustard powder, and Guntur chilli.',
        ingredients: ['Raw Mango', 'Mustard', 'Guntur Chilli'],
        spiceLevel: 'Spicy',
        packSizes: [
          { label: '250g', weightGrams: 250, originalPrice: 180, offerPrice: 150 },
          { label: '500g', weightGrams: 500, originalPrice: 340, offerPrice: 290 },
        ],
        trackStock: true,
        stockQuantity: 10,
        bestSeller: true,
        active: true,
      });
    expect(prodRes.status).toBe(201);
    activeProductId = prodRes.body.product._id;

    // Create inactive product
    const inactiveRes = await request(app)
      .post('/api/admin/products')
      .set('Cookie', adminCookie)
      .send({
        name: 'Out of Season Pickle',
        category: categoryId,
        foodType: 'VEG',
        shortDescription: 'Currently inactive pickle.',
        description: 'Currently unavailable seasonal batch.',
        packSizes: [{ label: '250g', originalPrice: 150, offerPrice: 140 }],
        active: false,
      });
    expect(inactiveRes.status).toBe(201);
    inactiveProductId = inactiveRes.body.product._id;
  });

  it('handles customer Email OTP request, hashing, cooldown, wrong attempts, expiry, and verification', async () => {
    // Reject disposable email
    const dispRes = await request(app)
      .post('/api/auth/request-otp')
      .send({ email: 'spam@mailinator.com' });
    expect(dispRes.status).toBe(400);

    // Valid OTP request
    const reqRes = await request(app)
      .post('/api/auth/request-otp')
      .send({ email: '  Kiran.Customer@gmail.com  ' });
    expect(reqRes.status).toBe(200);
    expect(reqRes.body.success).toBe(true);
    expect(lastCapturedOtp).toMatch(/^\d{6}$/);

    // Verify stored token uses hash, NOT plain OTP
    const storedToken = await OtpToken.findOne({ email: 'kiran.customer@gmail.com' });
    expect(storedToken).toBeTruthy();
    expect(storedToken!.hash).not.toBe(lastCapturedOtp);
    expect(storedToken!.hash.length).toBe(64);

    // Enforce 60s resend cooldown
    const cooldownRes = await request(app)
      .post('/api/auth/request-otp')
      .send({ email: 'kiran.customer@gmail.com' });
    expect(cooldownRes.status).toBe(429);

    // Wrong OTP 5 times invalidates token
    for (let i = 0; i < 5; i++) {
      const badOtp = lastCapturedOtp === '000000' ? '111111' : '000000';
      const wrongRes = await request(app)
        .post('/api/auth/verify-otp')
        .send({ email: 'kiran.customer@gmail.com', otp: badOtp });
      expect(wrongRes.status).toBe(400);
    }
    const tokenAfter5 = await OtpToken.findOne({ email: 'kiran.customer@gmail.com' });
    expect(tokenAfter5).toBeNull();

    // Bypass cooldown in DB for second OTP request to test expiry + valid login
    await OtpToken.deleteMany({ email: 'kiran.customer@gmail.com' });
    await request(app)
      .post('/api/auth/request-otp')
      .send({ email: 'kiran.customer@gmail.com' });
    const expiredOtp = lastCapturedOtp;
    await OtpToken.updateOne(
      { email: 'kiran.customer@gmail.com' },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );
    const expRes = await request(app)
      .post('/api/auth/verify-otp')
      .send({ email: 'kiran.customer@gmail.com', otp: expiredOtp });
    expect(expRes.status).toBe(400);

    // Fresh OTP request & valid verification
    await OtpToken.deleteMany({ email: 'kiran.customer@gmail.com' });
    await request(app)
      .post('/api/auth/request-otp')
      .send({ email: 'kiran.customer@gmail.com' });
    const goodOtp = lastCapturedOtp;

    const verifyRes = await request(app)
      .post('/api/auth/verify-otp')
      .send({ email: 'kiran.customer@gmail.com', otp: goodOtp });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.customer.email).toBe('kiran.customer@gmail.com');
    customerCookie = verifyRes.headers['set-cookie'][0];
    expect(customerCookie).toContain('HttpOnly');

    // Single-use: reusing same OTP fails
    const reuseRes = await request(app)
      .post('/api/auth/verify-otp')
      .send({ email: 'kiran.customer@gmail.com', otp: goodOtp });
    expect(reuseRes.status).toBe(400);

    // Customer created in DB
    const dbCust = await Customer.findOne({ email: 'kiran.customer@gmail.com' });
    expect(dbCust).toBeTruthy();

    // GET /api/auth/me works
    const meRes = await request(app).get('/api/auth/me').set('Cookie', customerCookie);
    expect(meRes.status).toBe(200);
    expect(meRes.body.customer.email).toBe('kiran.customer@gmail.com');
  });

  it('rejects unauthenticated order, invalid mobile/PIN with field errors, inactive product, and creates valid order ignoring tampered client fields', async () => {
    // 1. Unauthenticated order blocked
    const unauthRes = await request(app).post('/api/orders').send({});
    expect(unauthRes.status).toBe(401);

    // 2. Invalid mobile returns structured { success: false, message, errors: [{ field, message }] }
    const badMobileRes = await request(app)
      .post('/api/orders')
      .set('Cookie', customerCookie)
      .set('X-Idempotency-Key', 'idem-bad-mobile-001')
      .send({
        customer: {
          fullName: 'Kiran Rao',
          mobile: '12345',
          addressLine: '12-4-56 MG Road',
          villageOrCity: 'Guntur',
          district: 'Guntur',
          state: 'Andhra Pradesh',
          pinCode: '522001',
        },
        items: [{ productId: activeProductId, packSizeLabel: '250g', quantity: 1 }],
        paymentMethod: 'COD',
      });
    expect(badMobileRes.status).toBe(400);
    expect(badMobileRes.body.success).toBe(false);
    expect(badMobileRes.body.errors[0].field).toBe('customer.mobile');

    // 3. Invalid PIN returns field error
    const badPinRes = await request(app)
      .post('/api/orders')
      .set('Cookie', customerCookie)
      .set('X-Idempotency-Key', 'idem-bad-pin-001')
      .send({
        customer: {
          fullName: 'Kiran Rao',
          mobile: '9876543210',
          addressLine: '12-4-56 MG Road',
          villageOrCity: 'Guntur',
          district: 'Guntur',
          state: 'Andhra Pradesh',
          pinCode: '5220',
        },
        items: [{ productId: activeProductId, packSizeLabel: '250g', quantity: 1 }],
        paymentMethod: 'COD',
      });
    expect(badPinRes.status).toBe(400);
    expect(badPinRes.body.errors[0].field).toBe('customer.pinCode');

    // 4. Inactive product rejected with clear message
    const inactiveRes = await request(app)
      .post('/api/orders')
      .set('Cookie', customerCookie)
      .set('X-Idempotency-Key', 'idem-inactive-001')
      .send({
        customer: {
          fullName: 'Kiran Rao',
          mobile: '9876543210',
          addressLine: '12-4-56 MG Road',
          villageOrCity: 'Guntur',
          district: 'Guntur',
          state: 'Andhra Pradesh',
          pinCode: '522001',
        },
        items: [{ productId: inactiveProductId, packSizeLabel: '250g', quantity: 1 }],
        paymentMethod: 'COD',
      });
    expect(inactiveRes.status).toBe(400);
    expect(inactiveRes.body.message).toContain('inactive');

    // 5. Valid order with +91 mobile normalization, tampered extra fields ignored, server recalculates DB prices
    const validPayload = {
      idempotencyKey: 'idem-valid-order-0001',
      customer: {
        fullName: 'Kiran Rao',
        mobile: '+91 98765 43210',
        addressLine: '12-4-56 MG Road',
        villageOrCity: 'Guntur',
        district: 'Guntur',
        state: 'Andhra Pradesh',
        pinCode: '522001',
        deliveryInstructions: '',
      },
      items: [
        {
          productId: activeProductId,
          packSizeLabel: '500g',
          quantity: 2,
          unitOfferPrice: 1, // tampered client price — must be ignored!
          selectedCustomizations: [
            { optionId: spiceOptionId, selectedValues: ['spicy'] },
            { optionId: oilOptionId, selectedValues: ['groundnut-oil'] },
          ],
        },
      ],
      paymentMethod: 'COD',
    };

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Cookie', customerCookie)
      .set('X-Idempotency-Key', 'idem-valid-order-0001')
      .send(validPayload);

    expect(orderRes.status).toBe(201);
    expect(orderRes.body.order.orderNumber).toMatch(/^ARP-\d{8}-0001$/);
    expect(orderRes.body.order.customer.email).toBe('kiran.customer@gmail.com');
    expect(orderRes.body.order.customer.mobile).toBe('9876543210');
    // 500g offerPrice (290) + groundnut oil (20) = 310 * 2 = 620, + 60 delivery = 680
    expect(orderRes.body.order.subtotal).toBe(620);
    expect(orderRes.body.order.grandTotal).toBe(680);
    expect(orderRes.body.whatsappUrl).toContain('https://wa.me/918884479045?text=');

    createdOrderNumber = orderRes.body.order.orderNumber;
    createdOrderId = orderRes.body.order._id;

    // Stock decremented atomically (10 - 2 = 8)
    const updatedProd = await Product.findById(activeProductId).lean();
    expect(updatedProd!.stockQuantity).toBe(8);

    // 6. Duplicate idempotency key deduplicates without creating another order
    const dupRes = await request(app)
      .post('/api/orders')
      .set('Cookie', customerCookie)
      .set('X-Idempotency-Key', 'idem-valid-order-0001')
      .send(validPayload);
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.deduplicated).toBe(true);
    expect(dupRes.body.order.orderNumber).toBe(createdOrderNumber);
  });

  it('scopes GET /api/orders/my strictly to the logged-in customer and keeps guest tracking working', async () => {
    const myRes = await request(app).get('/api/orders/my').set('Cookie', customerCookie);
    expect(myRes.status).toBe(200);
    expect(myRes.body.orders.length).toBe(1);
    expect(myRes.body.orders[0].orderNumber).toBe(createdOrderNumber);

    // Second customer logs in via OTP and sees 0 orders
    await request(app).post('/api/auth/request-otp').send({ email: 'other@gmail.com' });
    const verify2 = await request(app)
      .post('/api/auth/verify-otp')
      .send({ email: 'other@gmail.com', otp: lastCapturedOtp });
    secondCustomerCookie = verify2.headers['set-cookie'][0];

    const myRes2 = await request(app).get('/api/orders/my').set('Cookie', secondCustomerCookie);
    expect(myRes2.status).toBe(200);
    expect(myRes2.body.orders.length).toBe(0);

    // Guest tracking works with orderNumber + mobile
    const trackRes = await request(app)
      .post('/api/orders/track')
      .send({ orderNumber: createdOrderNumber, mobile: '9876543210' });
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.order.orderNumber).toBe(createdOrderNumber);
  });

  it('allows admin to view verified customers, update order status, and locks admin after repeated failed logins', async () => {
    const statusRes = await request(app)
      .patch(`/api/admin/orders/${createdOrderId}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'Confirmed', note: 'Confirmed' });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.order.status).toBe('Confirmed');

    const custListRes = await request(app)
      .get('/api/admin/customers')
      .set('Cookie', adminCookie);
    expect(custListRes.status).toBe(200);
    const kiran = custListRes.body.customers.find(
      (c: { email: string }) => c.email === 'kiran.customer@gmail.com'
    );
    expect(kiran).toBeDefined();
    expect(kiran.orderCount).toBe(1);
    expect(kiran.totalSpent).toBe(680);

    // Trigger admin lockout after 5 wrong password attempts
    for (let i = 0; i < 4; i++) {
      const r = await request(app)
        .post('/api/admin/login')
        .send({ email: 'owner@arshitpickles.test', password: 'WrongPassword!' });
      expect(r.status).toBe(401);
    }
    const lockRes = await request(app)
      .post('/api/admin/login')
      .send({ email: 'owner@arshitpickles.test', password: 'WrongPassword!' });
    expect(lockRes.status).toBe(423);
  });

  it('supports GET /api/auth/session, product suggestions, and contact form with honeypot & admin inbox', async () => {
    const anonSession = await request(app).get('/api/auth/session');
    expect(anonSession.status).toBe(200);
    expect(anonSession.body.authenticated).toBe(false);

    const authSession = await request(app)
      .get('/api/auth/session')
      .set('Cookie', customerCookie);
    expect(authSession.status).toBe(200);
    expect(authSession.body.authenticated).toBe(true);

    const sugRes = await request(app).get('/api/products/suggest?q=Mango');
    expect(sugRes.status).toBe(200);
    expect(sugRes.body.suggestions.length).toBeGreaterThanOrEqual(1);

    // Honeypot trap ignores spam silently
    const spamRes = await request(app).post('/api/contact').send({
      name: 'Bot',
      mobile: '9876543210',
      email: 'bot@gmail.com',
      message: 'Spam message',
      website: 'https://spam.invalid',
    });
    expect(spamRes.status).toBe(200);

    // Real contact enquiry saved to DB
    const contactRes = await request(app).post('/api/contact').send({
      name: 'Suresh',
      mobile: '+91 98765 12345',
      email: 'suresh@gmail.com',
      message: 'Do you accept festival bulk gift orders?',
    });
    expect(contactRes.status).toBe(201);

    const msgListRes = await request(app)
      .get('/api/admin/messages')
      .set('Cookie', adminCookie);
    expect(msgListRes.status).toBe(200);
    expect(msgListRes.body.messages.length).toBe(1);
    expect(msgListRes.body.unreadCount).toBe(1);
    expect(msgListRes.body.messages[0].name).toBe('Suresh');
  });

  it('keeps local development SMTP email working with 10s timeouts, startup verify(), and safe 503 error logging', async () => {
    const prevUser = env.smtp.user;
    const prevPass = env.smtp.pass;
    const prevScriptUrl = env.gmailScript.url;
    const prevScriptSecret = env.gmailScript.secret;
    const prevProvider = env.emailProvider;
    const prevIsProd = env.isProd;
    env.isProd = false;
    env.emailProvider = 'auto';
    env.gmailScript.url = '';
    env.gmailScript.secret = '';
    env.smtp.user = 'sender@arshitpickles.test';
    env.smtp.pass = 'SuperSecretSmtpAppPassword123';

    const verifyMock = vi.fn().mockResolvedValueOnce(true);
    const smtpFailure = Object.assign(new Error('Invalid login: 535-5.7.8 Username and Password not accepted'), {
      code: 'EAUTH',
      command: 'AUTH PLAIN',
      responseCode: 535,
    });
    const sendMailMock = vi.fn().mockRejectedValueOnce(smtpFailure);

    const createTransportSpy = vi.spyOn(nodemailer, 'createTransport').mockImplementation((options: unknown) => {
      const transportOpts = options as {
        connectionTimeout?: number;
        greetingTimeout?: number;
        socketTimeout?: number;
      };
      expect(transportOpts.connectionTimeout).toBe(10000);
      expect(transportOpts.greetingTimeout).toBe(10000);
      expect(transportOpts.socketTimeout).toBe(10000);
      return {
        verify: verifyMock,
        sendMail: sendMailMock,
      } as unknown as ReturnType<typeof nodemailer.createTransport>;
    });

    const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    // Restore sendOtpEmail spy so the real emailService implementation runs
    otpSpy.mockRestore();

    try {
      await emailService.verifySmtp();
      expect(verifyMock).toHaveBeenCalledTimes(1);
      expect(consoleLogSpy).toHaveBeenCalledWith('SMTP ready');

      const testEmail = 'smtp-fail-test@gmail.com';
      await OtpToken.deleteMany({ email: testEmail });

      const failRes = await request(app)
        .post('/api/auth/request-otp')
        .send({ email: testEmail });

      expect(failRes.status).toBe(503);
      expect(failRes.body.success).toBe(false);
      expect(failRes.body.code).toBe('EMAIL_SEND_FAILED');
      expect(failRes.body.message).toContain('Unable to send verification email');

      // Token must be cleaned up on email failure
      const cleanedToken = await OtpToken.findOne({ email: testEmail });
      expect(cleanedToken).toBeNull();

      // Safe SMTP diagnostic log: includes code/command/responseCode/message, never OTP/password/body
      expect(consoleErrorSpy).toHaveBeenCalledWith('OTP email send failed:', {
        code: 'EAUTH',
        command: 'AUTH PLAIN',
        responseCode: 535,
        message: 'Invalid login: 535-5.7.8 Username and Password not accepted',
      });
      const serializedLogs = JSON.stringify(consoleErrorSpy.mock.calls);
      expect(serializedLogs).not.toContain('SuperSecretSmtpAppPassword123');
      expect(serializedLogs).not.toContain('Traditional Taste');
    } finally {
      createTransportSpy.mockRestore();
      consoleLogSpy.mockRestore();
      consoleErrorSpy.mockRestore();
      env.smtp.user = prevUser;
      env.smtp.pass = prevPass;
      env.gmailScript.url = prevScriptUrl;
      env.gmailScript.secret = prevScriptSecret;
      env.emailProvider = prevProvider;
      env.isProd = prevIsProd;
    }
  });

  it('trims whitespace and trailing slashes in CORS_ORIGINS and logs blocked CORS origins concisely without stack traces or cookies/headers', async () => {
    expect(
      parseOrigins(' https://shop.arshit.in/ , http://localhost:5173/// , * ,  ')
    ).toEqual(['https://shop.arshit.in', 'http://localhost:5173']);
    expect(normalizeOrigin(' https://admin.arshit.in/ ')).toBe('https://admin.arshit.in');

    const prodLists = buildOriginLists(
      ' https://arshit-store.vercel.app/ ',
      'https://arshit-admin.vercel.app/login',
      ' https://www.arshitpickles.com/ , * '
    );
    expect(prodLists.clientUrl).toBe('https://arshit-store.vercel.app');
    expect(prodLists.adminUrl).toBe('https://arshit-admin.vercel.app');
    expect(prodLists.customerOrigins).toContain('https://arshit-store.vercel.app');
    expect(prodLists.customerOrigins).toContain('https://www.arshitpickles.com');
    expect(prodLists.customerOrigins).toContain('http://localhost:5173');
    expect(prodLists.customerOrigins).not.toContain('https://arshit-admin.vercel.app');
    expect(prodLists.customerOrigins).not.toContain('*');
    expect(prodLists.adminOrigins).toContain('https://arshit-admin.vercel.app');
    expect(prodLists.adminOrigins).toContain('http://localhost:5174');
    expect(prodLists.adminOrigins).not.toContain('https://arshit-store.vercel.app');
    expect(prodLists.adminOrigins).not.toContain('*');

    const allowedRes = await request(app)
      .get('/api/products')
      .set('Origin', 'http://localhost:5173/');
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['access-control-allow-origin']).toBeTruthy();

    // Production Vercel origins + OPTIONS preflight with credentials, methods, and headers
    const customerPreflight = await request(app)
      .options('/api/customer/profile')
      .set('Origin', 'https://arshit-andhra-pickles.vercel.app')
      .set('Access-Control-Request-Method', 'PATCH')
      .set('Access-Control-Request-Headers', 'Content-Type, Authorization');
    expect(customerPreflight.status).toBe(204);
    expect(customerPreflight.headers['access-control-allow-origin']).toBe(
      'https://arshit-andhra-pickles.vercel.app'
    );
    expect(customerPreflight.headers['access-control-allow-credentials']).toBe('true');

    const adminPreflight = await request(app)
      .options('/api/admin/login')
      .set('Origin', 'https://arshit-andhra-pickles-admin.vercel.app')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'Content-Type, Authorization');
    expect(adminPreflight.status).toBe(204);
    expect(adminPreflight.headers['access-control-allow-origin']).toBe(
      'https://arshit-andhra-pickles-admin.vercel.app'
    );
    expect(adminPreflight.headers['access-control-allow-credentials']).toBe('true');
    expect(adminPreflight.headers['access-control-allow-methods']).toContain('POST');
    expect(adminPreflight.headers['access-control-allow-headers']).toContain('Authorization');

    // Vercel preview URLs for exact project prefixes only
    const customerPreviewRes = await request(app)
      .get('/api/auth/session')
      .set(
        'Origin',
        'https://arshit-andhra-pickles-pcizxitfy-2400032826s-projects.vercel.app'
      );
    expect(customerPreviewRes.status).toBe(200);
    expect(customerPreviewRes.headers['access-control-allow-origin']).toBe(
      'https://arshit-andhra-pickles-pcizxitfy-2400032826s-projects.vercel.app'
    );

    const adminPreviewPreflight = await request(app)
      .options('/api/admin/me')
      .set(
        'Origin',
        'https://arshit-andhra-pickles-admin-rca5d3uy7-2400032826s-projects.vercel.app'
      )
      .set('Access-Control-Request-Method', 'GET')
      .set('Access-Control-Request-Headers', 'Content-Type, Authorization');
    expect(adminPreviewPreflight.status).toBe(204);
    expect(adminPreviewPreflight.headers['access-control-allow-origin']).toBe(
      'https://arshit-andhra-pickles-admin-rca5d3uy7-2400032826s-projects.vercel.app'
    );

    // Unrelated Vercel domains must be rejected (never allow *.vercel.app)
    const rogueVercelCustomer = await request(app)
      .get('/api/auth/session')
      .set('Origin', 'https://evil-store.vercel.app');
    expect(rogueVercelCustomer.status).toBe(403);

    const rogueVercelAdmin = await request(app)
      .options('/api/admin/login')
      .set('Origin', 'https://arshit-andhra-pickles-other.vercel.app');
    expect(rogueVercelAdmin.status).toBe(403);

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      const blockedRes = await request(app)
        .post('/api/auth/request-otp')
        .set('Origin', 'https://evil.example.com')
        .set('Cookie', 'aap_customer_token=secret_cookie_value')
        .set('Authorization', 'Bearer secret_header_token')
        .send({ email: 'kiran@gmail.com' });

      expect(blockedRes.status).toBe(403);
      expect(blockedRes.body.success).toBe(false);
      expect(errSpy).not.toHaveBeenCalled();
      expect(warnSpy).toHaveBeenCalledTimes(1);

      const warnMsg = String(warnSpy.mock.calls[0][0]);
      expect(warnMsg).toContain('CORS blocked origin: https://evil.example.com');
      expect(warnMsg).toContain('/api/auth/request-otp');
      expect(warnMsg).not.toContain('secret_cookie_value');
      expect(warnMsg).not.toContain('secret_header_token');
      expect(warnMsg).not.toContain('\n    at ');
    } finally {
      warnSpy.mockRestore();
      errSpy.mockRestore();
    }
  });

  it('sends production OTP emails via Google Apps Script HTTPS (handling redirects + JSON confirmation) and safely rejects unauthorized, network, redirect-only, and failed delivery responses', async () => {
    const prevIsProd = env.isProd;
    const prevProvider = env.emailProvider;
    const prevScriptUrl = env.gmailScript.url;
    const prevScriptSecret = env.gmailScript.secret;
    const prevSmtpPass = env.smtp.pass;

    const testScriptUrl =
      'https://script.google.com/macros/s/test-deployment-id/exec';
    const testSecret = 'apps_script_super_secret_token_2026';

    env.isProd = true;
    env.emailProvider = 'auto';
    env.gmailScript.url = testScriptUrl;
    env.gmailScript.secret = testSecret;
    // Production must ignore SMTP credentials and use Google Apps Script HTTPS
    env.smtp.pass = 'ignored_in_production_smtp_pass';

    const createTransportSpy = vi.spyOn(nodemailer, 'createTransport');
    const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    try {
      await emailService.verifyTransport();
      expect(consoleLogSpy).toHaveBeenCalledWith('Email transport ready (Google Apps Script HTTPS)');
      expect(createTransportSpy).not.toHaveBeenCalled();

      // 1. Successful delivery across Apps Script 302 redirect -> GET -> JSON { success: true }
      const customerEmail = 'priya.customer@gmail.com';
      await OtpToken.deleteMany({ email: customerEmail });

      fetchSpy
        .mockResolvedValueOnce({
          ok: false,
          status: 302,
          headers: new Headers({
            location: 'https://script.googleusercontent.com/macros/echo?user_content_key=abc',
          }),
          text: async () => '',
        } as unknown as Response)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ success: true }),
        } as unknown as Response);

      const okReq = await request(app)
        .post('/api/auth/request-otp')
        .send({ email: customerEmail });
      expect(okReq.status).toBe(200);
      expect(okReq.body.success).toBe(true);
      expect(createTransportSpy).not.toHaveBeenCalled();
      expect(fetchSpy).toHaveBeenCalledTimes(2);

      const [postUrl, postInit] = fetchSpy.mock.calls[0];
      expect(String(postUrl)).toBe(testScriptUrl);
      expect((postInit as RequestInit).method).toBe('POST');
      expect((postInit as RequestInit).redirect).toBe('follow');
      expect((postInit as RequestInit).headers).toEqual({
        'Content-Type': 'application/json',
      });
      const postedBody = JSON.parse(String((postInit as RequestInit).body));
      expect(postedBody.secret).toBe(testSecret);
      expect(postedBody.email).toBe(customerEmail);
      expect(postedBody.otp).toMatch(/^\d{6}$/);

      const [redirectUrl, redirectInit] = fetchSpy.mock.calls[1];
      expect(String(redirectUrl)).toBe(
        'https://script.googleusercontent.com/macros/echo?user_content_key=abc'
      );
      expect((redirectInit as RequestInit).method).toBe('GET');

      const verifyRes = await request(app)
        .post('/api/auth/verify-otp')
        .send({ email: customerEmail, otp: postedBody.otp });
      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.customer.email).toBe(customerEmail);

      // 2. Redirect alone without JSON confirmation must NOT report delivery success
      const redirectOnlyEmail = 'redirect.only@gmail.com';
      await OtpToken.deleteMany({ email: redirectOnlyEmail });
      fetchSpy.mockResolvedValueOnce({
        ok: false,
        status: 302,
        headers: new Headers(),
        text: async () => '',
      } as unknown as Response);

      const redirectFailRes = await request(app)
        .post('/api/auth/request-otp')
        .send({ email: redirectOnlyEmail });
      expect(redirectFailRes.status).toBe(503);
      expect(redirectFailRes.body.code).toBe('EMAIL_SEND_FAILED');
      expect(await OtpToken.findOne({ email: redirectOnlyEmail })).toBeNull();

      // 3. Unauthorized Apps Script response ({ success: false, error: 'Unauthorized' })
      const unauthEmail = 'unauth.test@gmail.com';
      await OtpToken.deleteMany({ email: unauthEmail });
      fetchSpy.mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            success: false,
            error: `Unauthorized for ${unauthEmail} with ${testSecret}`,
          }),
      } as unknown as Response);

      const unauthRes = await request(app)
        .post('/api/auth/request-otp')
        .send({ email: unauthEmail });
      expect(unauthRes.status).toBe(503);
      expect(unauthRes.body.code).toBe('EMAIL_SEND_FAILED');
      expect(await OtpToken.findOne({ email: unauthEmail })).toBeNull();
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'OTP email send failed:',
        expect.objectContaining({
          code: 'APPS_SCRIPT_UNAUTHORIZED',
        })
      );

      // 4. Network error (e.g. ECONNREFUSED)
      const netErrEmail = 'network.err@gmail.com';
      await OtpToken.deleteMany({ email: netErrEmail });
      const netErr = Object.assign(new Error(`connect ECONNREFUSED (${netErrEmail})`), {
        code: 'ECONNREFUSED',
      });
      fetchSpy.mockRejectedValueOnce(netErr);

      const netRes = await request(app)
        .post('/api/auth/request-otp')
        .send({ email: netErrEmail });
      expect(netRes.status).toBe(503);
      expect(netRes.body.code).toBe('EMAIL_SEND_FAILED');
      expect(await OtpToken.findOne({ email: netErrEmail })).toBeNull();

      // 5. Failed email delivery reported in JSON ({ success: false, error: '...' })
      const failedEmail = 'failed.delivery@gmail.com';
      await OtpToken.deleteMany({ email: failedEmail });
      fetchSpy.mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            success: false,
            error: `MailApp limit reached sending to ${failedEmail}`,
          }),
      } as unknown as Response);

      const failedDeliveryRes = await request(app)
        .post('/api/auth/request-otp')
        .send({ email: failedEmail });
      expect(failedDeliveryRes.status).toBe(503);
      expect(failedDeliveryRes.body.code).toBe('EMAIL_SEND_FAILED');
      expect(await OtpToken.findOne({ email: failedEmail })).toBeNull();

      // Verify logs never expose OTPs, secret, or any customer email address
      const serializedLogs = JSON.stringify(consoleErrorSpy.mock.calls);
      expect(serializedLogs).not.toContain(testSecret);
      expect(serializedLogs).not.toContain(postedBody.otp);
      expect(serializedLogs).not.toContain(unauthEmail);
      expect(serializedLogs).not.toContain(netErrEmail);
      expect(serializedLogs).not.toContain(failedEmail);

      // 6. Missing Apps Script config in production fails safely without touching SMTP
      env.gmailScript.secret = '';
      const missingConfigRes = await request(app)
        .post('/api/auth/request-otp')
        .send({ email: 'missing.script@gmail.com' });
      expect(missingConfigRes.status).toBe(503);
      expect(missingConfigRes.body.code).toBe('EMAIL_SEND_FAILED');
      expect(missingConfigRes.body.message).toContain('GMAIL_SCRIPT_URL');
      expect(createTransportSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
      createTransportSpy.mockRestore();
      consoleLogSpy.mockRestore();
      consoleErrorSpy.mockRestore();
      env.isProd = prevIsProd;
      env.emailProvider = prevProvider;
      env.gmailScript.url = prevScriptUrl;
      env.gmailScript.secret = prevScriptSecret;
      env.smtp.pass = prevSmtpPass;
    }
  });

  it('supports full customer registration (name+mobile+email), 24h session persistence, logout server-side invalidation, expired session check, profile editing, duplicate mobile protection, and Out for Delivery tracking sync', async () => {
    let capturedOtp = '';
    const spy = vi
      .spyOn(emailService, 'sendOtpEmail')
      .mockImplementation(async ({ otp }) => {
        capturedOtp = otp;
      });

    try {
      const regEmail = 'lakshmi.devi@gmail.com';
      const regMobile = '9988776655';
      await Customer.deleteMany({ email: regEmail });
      await OtpToken.deleteMany({ email: regEmail });

      // 1. Validation rejects invalid mobile on registration OTP request
      const badMobileReq = await request(app)
        .post('/api/auth/request-otp')
        .send({ name: 'Lakshmi Devi', mobile: '12345', email: regEmail });
      expect(badMobileReq.status).toBe(400);

      // 2. Duplicate mobile belonging to Kiran (9876543210) is rejected before sending OTP
      const dupMobileReq = await request(app)
        .post('/api/auth/request-otp')
        .send({ name: 'Lakshmi Devi', mobile: '9876543210', email: regEmail });
      expect(dupMobileReq.status).toBe(409);

      // 3. Valid registration OTP request + verification sets 24h persistent cookie & saves name/mobile
      const reqOtpRes = await request(app)
        .post('/api/auth/request-otp')
        .send({ name: 'Lakshmi Devi', mobile: '+91 9988776655', email: regEmail });
      expect(reqOtpRes.status).toBe(200);
      expect(capturedOtp).toMatch(/^\d{6}$/);

      const verifyRes = await request(app)
        .post('/api/auth/verify-otp')
        .send({
          name: 'Lakshmi Devi',
          mobile: '9988776655',
          email: regEmail,
          otp: capturedOtp,
        });
      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.customer.name).toBe('Lakshmi Devi');
      expect(verifyRes.body.customer.mobile).toBe(regMobile);
      expect(verifyRes.body.customer.createdAt).toBeTruthy();

      const setCookie = verifyRes.headers['set-cookie'][0];
      expect(setCookie).toContain('HttpOnly');
      expect(setCookie).toContain('Max-Age=86400'); // 24 hours persistent session

      // 4. Session persists across requests & customer can view/edit profile (both /api/customer/profile and /customer/profile)
      const unauthProfileApi = await request(app).get('/api/customer/profile');
      expect(unauthProfileApi.status).toBe(401);
      const unauthProfileAlias = await request(app).get('/customer/profile');
      expect(unauthProfileAlias.status).toBe(401);

      const profileRes = await request(app)
        .get('/api/customer/profile')
        .set('Cookie', setCookie);
      expect(profileRes.status).toBe(200);
      expect(profileRes.body.customer.name).toBe('Lakshmi Devi');
      expect(profileRes.body.customer.mobile).toBe(regMobile);

      const profileAliasRes = await request(app)
        .get('/customer/profile')
        .set('Cookie', setCookie);
      expect(profileAliasRes.status).toBe(200);
      expect(profileAliasRes.body.customer.name).toBe('Lakshmi Devi');

      // Bearer token fallback (when cross-origin cookies are blocked) also loads/saves profile & respects logout
      const bearerToken = verifyRes.body.token as string;
      expect(bearerToken).toBeTruthy();
      const bearerProfileRes = await request(app)
        .get('/api/customer/profile')
        .set('Authorization', `Bearer ${bearerToken}`);
      expect(bearerProfileRes.status).toBe(200);
      expect(bearerProfileRes.body.customer.email).toBe(regEmail);

      // Reject updating profile to Kiran's mobile number (9876543210)
      const dupProfileRes = await request(app)
        .patch('/api/customer/profile')
        .set('Cookie', setCookie)
        .send({ name: 'Lakshmi Devi', mobile: '9876543210' });
      expect(dupProfileRes.status).toBe(409);

      const updateProfileRes = await request(app)
        .patch('/api/customer/profile')
        .set('Cookie', setCookie)
        .send({ name: 'Lakshmi Narayana', mobile: '9988776654' });
      expect(updateProfileRes.status).toBe(200);
      expect(updateProfileRes.body.customer.name).toBe('Lakshmi Narayana');
      expect(updateProfileRes.body.customer.mobile).toBe('9988776654');

      // 5. Customer cannot access another customer's order via /api/orders/my/:orderNumber
      const otherOrderRes = await request(app)
        .get(`/api/orders/my/${createdOrderNumber}`)
        .set('Cookie', setCookie);
      expect(otherOrderRes.status).toBe(404);

      // Owner CAN fetch their own order via /api/orders/my/:orderNumber
      const ownOrderRes = await request(app)
        .get(`/api/orders/my/${createdOrderNumber}`)
        .set('Cookie', customerCookie);
      expect(ownOrderRes.status).toBe(200);
      expect(ownOrderRes.body.order.orderNumber).toBe(createdOrderNumber);

      // 6. Admin updates status to 'Out for Delivery' + expectedDeliveryDate; visible to customer & public tracking
      const targetDeliveryIso = new Date('2026-12-10T00:00:00.000Z').toISOString();
      const adminStageRes = await request(app)
        .patch(`/api/admin/orders/${createdOrderId}/status`)
        .set('Cookie', adminCookie)
        .send({
          status: 'Out for Delivery',
          note: 'Out for delivery via local courier',
          expectedDeliveryDate: targetDeliveryIso,
        });
      expect(adminStageRes.status).toBe(200);
      expect(adminStageRes.body.order.status).toBe('Out for Delivery');
      expect(adminStageRes.body.order.expectedDeliveryDate).toBe(targetDeliveryIso);

      const trackedByOwner = await request(app)
        .get(`/api/orders/my/${createdOrderNumber}`)
        .set('Cookie', customerCookie);
      expect(trackedByOwner.status).toBe(200);
      expect(trackedByOwner.body.order.status).toBe('Out for Delivery');
      expect(trackedByOwner.body.order.expectedDeliveryDate).toBe(targetDeliveryIso);

      const trackedByGuest = await request(app)
        .post('/api/orders/track')
        .send({ orderNumber: createdOrderNumber, mobile: '9876543210' });
      expect(trackedByGuest.status).toBe(200);
      expect(trackedByGuest.body.order.status).toBe('Out for Delivery');
      expect(trackedByGuest.body.order.expectedDeliveryDate).toBe(targetDeliveryIso);

      // 7. Logout immediately invalidates server-side sessionVersion even if old cookie is replayed
      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', setCookie);
      expect(logoutRes.status).toBe(200);

      const replayMe = await request(app).get('/api/auth/me').set('Cookie', setCookie);
      expect(replayMe.status).toBe(401);

      const replaySession = await request(app).get('/api/auth/session').set('Cookie', setCookie);
      expect(replaySession.status).toBe(200);
      expect(replaySession.body.authenticated).toBe(false);

      const replayBearerProfile = await request(app)
        .get('/api/customer/profile')
        .set('Authorization', `Bearer ${bearerToken}`);
      expect(replayBearerProfile.status).toBe(401);

      // 8. Expired JWT session is rejected
      const expiredJwt = jwt.sign(
        { sub: verifyRes.body.customer.id, email: regEmail, type: 'customer', sv: 2 },
        env.jwtSecret,
        { expiresIn: -10 }
      );
      const expiredCookie = `aap_customer_token=${expiredJwt}`;
      const expiredMe = await request(app).get('/api/auth/me').set('Cookie', expiredCookie);
      expect(expiredMe.status).toBe(401);
      const expiredSession = await request(app).get('/api/auth/session').set('Cookie', expiredCookie);
      expect(expiredSession.body.authenticated).toBe(false);
    } finally {
      spy.mockRestore();
    }
  });

  it('enforces admin auth and magic-byte validation on licence & image uploads, and exposes read-only licence', async () => {
    const app = createApp();

    // Unauthenticated licence upload & delete must be rejected
    const unauthUpload = await request(app)
      .post('/api/admin/uploads/licence')
      .attach('file', Buffer.from('%PDF-1.4 test'), {
        filename: 'licence.pdf',
        contentType: 'application/pdf',
      });
    expect(unauthUpload.status).toBe(401);

    const unauthDelete = await request(app).delete('/api/admin/uploads/licence');
    expect(unauthDelete.status).toBe(401);

    // Reset admin lockout from earlier lockout test, then log in
    const { Admin } = await import('../models/Admin');
    await Admin.updateOne(
      { email: 'owner@arshitpickles.test' },
      { $set: { failedLoginAttempts: 0, lockUntil: null } }
    );
    const adminLogin = await request(app)
      .post('/api/admin/login')
      .send({ email: 'owner@arshitpickles.test', password: 'TestPassword@123' });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.body.token;

    // Spoofed .png file with plain text bytes must be rejected by magic-byte check
    const spoofedImage = await request(app)
      .post('/api/admin/uploads/image')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('image', Buffer.from('not-actually-a-png-file-content'), {
        filename: 'fake.png',
        contentType: 'image/png',
      });
    expect(spoofedImage.status).toBe(400);

    const spoofedLicence = await request(app)
      .post('/api/admin/uploads/licence')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from('not-actually-a-pdf-file-content'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });
    expect(spoofedLicence.status).toBe(400);

    // Public storefront returns foodLicence: null when none is uploaded
    const settingsRes = await request(app).get('/api/storefront/settings');
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.foodLicence).toBeNull();

    // Admin DELETE /api/admin/uploads/licence succeeds cleanly
    const delRes = await request(app)
      .delete('/api/admin/uploads/licence')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.foodLicence).toBeNull();
  });

  it('allows X-Idempotency-Key in OPTIONS /api/orders CORS preflight response', async () => {
    const app = createApp();
    const preflight = await request(app)
      .options('/api/orders')
      .set('Origin', 'https://arshit-andhra-pickles.vercel.app')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,x-idempotency-key');

    expect(preflight.status).toBe(204);
    expect(preflight.headers['access-control-allow-origin']).toBe(
      'https://arshit-andhra-pickles.vercel.app'
    );
    expect(String(preflight.headers['access-control-allow-headers']).toLowerCase()).toContain(
      'x-idempotency-key'
    );
  });

  it('synchronizes customer profile and orders across devices for the same verified email and isolates other accounts', async () => {
    const app = createApp();
    const email = 'ram.crossdevice@gmail.com';
    const capturedOtps: string[] = [];
    const spy = vi.spyOn(emailService, 'sendOtpEmail').mockImplementation(async ({ otp }) => {
      capturedOtps.push(otp);
    });

    try {
      // Device A login
      await request(app)
        .post('/api/auth/request-otp')
        .send({ name: 'Ram', mobile: '9876501122', email });
      const verifyA = await request(app)
        .post('/api/auth/verify-otp')
        .send({ name: 'Ram', mobile: '9876501122', email, otp: capturedOtps[0] });
      expect(verifyA.status).toBe(200);
      const tokenA = verifyA.body.token;
      const customerIdA = verifyA.body.customer.id;

      // Device B login with same email (uppercase/whitespace normalized)
      const { OtpToken } = await import('../models/OtpToken');
      await OtpToken.deleteMany({ email });
      await request(app)
        .post('/api/auth/request-otp')
        .send({ name: 'Ram', mobile: '9876501122', email: '  RAM.CrossDevice@gmail.com ' });
      const verifyB = await request(app)
        .post('/api/auth/verify-otp')
        .set('X-Forwarded-For', '10.0.0.2')
        .send({
          name: 'Ram',
          mobile: '9876501122',
          email: '  RAM.CrossDevice@gmail.com ',
          otp: capturedOtps[1],
        });
      expect(verifyB.status).toBe(200);
      expect(verifyB.body.customer.id).toBe(customerIdA);
      const tokenB = verifyB.body.token;

      // Device A and Device B both see the same orders list
      const ordersA = await request(app)
        .get('/api/orders/my')
        .set('Authorization', `Bearer ${tokenA}`);
      const ordersB = await request(app)
        .get('/api/orders/my')
        .set('Authorization', `Bearer ${tokenB}`);
      expect(ordersA.status).toBe(200);
      expect(ordersB.status).toBe(200);
      expect(ordersB.body.orders.length).toBe(ordersA.body.orders.length);

      // Different customer email cannot see Ram's account
      await request(app)
        .post('/api/auth/request-otp')
        .set('X-Forwarded-For', '10.0.0.3')
        .send({ name: 'Other', mobile: '9876509988', email: 'other.user@gmail.com' });
      const verifyOther = await request(app)
        .post('/api/auth/verify-otp')
        .set('X-Forwarded-For', '10.0.0.3')
        .send({
          name: 'Other',
          mobile: '9876509988',
          email: 'other.user@gmail.com',
          otp: capturedOtps[2],
        });
      expect(verifyOther.status).toBe(200);
      expect(verifyOther.body.customer.id).not.toBe(customerIdA);
    } finally {
      spy.mockRestore();
    }
  });
});
