// Regression tests for the Stage 2 backend fixes (bugs A, B, C, E, F).
// Runs against an in-memory MongoDB: `npm install` then `npm test`. No real database or credentials are touched.
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import bcrypt from 'bcryptjs';

let app, User, Item, Claim, mem, detectImageType;
const PW = 'Passw0rdTest';
const day = (n) => new Date(Date.now() - n * 86400000);

beforeAll(async () => {
  mem = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mem.getUri();
  process.env.JWT_SECRET = 'x'.repeat(48);
  process.env.NODE_ENV = 'test';
  process.env.CLIENT_ORIGINS = 'http://localhost:5500';
  await mongoose.connect(process.env.MONGODB_URI);
  ({ default: app } = await import('../src/app.js'));
  ({ default: User } = await import('../src/models/User.js'));
  ({ default: Item } = await import('../src/models/Item.js'));
  ({ default: Claim } = await import('../src/models/Claim.js'));
  ({ detectImageType } = await import('../src/utils/images.js'));
  await Promise.all([User.init(), Item.init(), Claim.init()]);
});
afterAll(async () => { await mongoose.disconnect(); await mem.stop(); });
beforeEach(async () => { await Promise.all([User.deleteMany({}), Item.deleteMany({}), Claim.deleteMany({})]); });

const register = async (email, name = 'Test User') => {
  const r = await request(app).post('/api/auth/register').send({ name, email, password: PW, confirmPassword: PW });
  return { token: r.body.token, id: r.body.user?.id, res: r };
};
const makeAdmin = async () => {
  await User.create({ name: 'Admin', email: 'admin@test.dev', passwordHash: await bcrypt.hash(PW, 4), role: 'admin' });
  const r = await request(app).post('/api/auth/login').send({ email: 'admin@test.dev', password: PW });
  return r.body.token;
};
const makeItem = (reportedBy, over = {}) => Item.create({ title: 'Silver Laptop', category: 'Electronics', description: 'Silver laptop with a sticker', location: 'Central Library', eventDate: day(1), listingType: 'found', reportedBy, ...over });
const claimBody = (itemId) => ({ itemId, ownershipExplanation: 'This is my laptop, I can describe it in detail.', identifyingDetails: 'Sticker shaped like a star' });
const auth = (t) => ({ Authorization: `Bearer ${t}` });

describe('Bug A: personal listings', () => {
  test('mine=true without a token is 401, not everyone\'s items', async () => {
    const a = await register('a@test.dev'); await makeItem(a.id);
    const r = await request(app).get('/api/items?mine=true');
    expect(r.status).toBe(401);
  });
  test('mine=true with an invalid token is 401', async () => {
    expect((await request(app).get('/api/items?mine=true').set(auth('not.a.token'))).status).toBe(401);
  });
  test('mine=true returns only the caller\'s items', async () => {
    const a = await register('a@test.dev'), b = await register('b@test.dev');
    await makeItem(a.id, { title: 'Mine one' }); await makeItem(b.id, { title: 'Theirs' });
    const r = await request(app).get('/api/items?mine=true').set(auth(a.token));
    expect(r.status).toBe(200); expect(r.body.items.map((i) => i.title)).toEqual(['Mine one']);
  });
  test('summary returns true totals', async () => {
    const a = await register('a@test.dev');
    for (let i = 0; i < 3; i++) await makeItem(a.id, { title: `Item number ${i}` });
    const r = await request(app).get('/api/items/me/summary').set(auth(a.token));
    expect(r.body.summary.totalReports).toBe(3);
  });
});

describe('Bug C: claim validation', () => {
  test('cannot claim own item (400)', async () => {
    const a = await register('a@test.dev'); const it = await makeItem(a.id);
    expect((await request(app).post('/api/claims').set(auth(a.token)).send(claimBody(it._id))).status).toBe(400);
  });
  test('cannot claim a lost-type listing (400)', async () => {
    const a = await register('a@test.dev'), b = await register('b@test.dev'); const it = await makeItem(a.id, { listingType: 'lost' });
    expect((await request(app).post('/api/claims').set(auth(b.token)).send(claimBody(it._id))).status).toBe(400);
  });
  test('cannot claim a resolved item (400)', async () => {
    const a = await register('a@test.dev'), b = await register('b@test.dev'); const it = await makeItem(a.id, { status: 'resolved' });
    expect((await request(app).post('/api/claims').set(auth(b.token)).send(claimBody(it._id))).status).toBe(400);
  });
  test('duplicate claim by the same student is 409', async () => {
    const a = await register('a@test.dev'), b = await register('b@test.dev'); const it = await makeItem(a.id);
    expect((await request(app).post('/api/claims').set(auth(b.token)).send(claimBody(it._id))).status).toBe(201);
    expect((await request(app).post('/api/claims').set(auth(b.token)).send(claimBody(it._id))).status).toBe(409);
  });
  test('weak evidence is rejected (400)', async () => {
    const a = await register('a@test.dev'), b = await register('b@test.dev'); const it = await makeItem(a.id);
    const r = await request(app).post('/api/claims').set(auth(b.token)).send({ itemId: it._id, ownershipExplanation: 'mine', identifyingDetails: 'x' });
    expect(r.status).toBe(400);
  });
  test('another student cannot read someone else\'s claim (403)', async () => {
    const a = await register('a@test.dev'), b = await register('b@test.dev'), c = await register('c@test.dev'); const it = await makeItem(a.id);
    const cl = await request(app).post('/api/claims').set(auth(b.token)).send(claimBody(it._id));
    expect((await request(app).get(`/api/claims/${cl.body.claim._id}`).set(auth(c.token))).status).toBe(403);
  });
});

describe('Bug B: claim approval consistency', () => {
  const setup = async () => {
    const owner = await register('o@test.dev'), s1 = await register('s1@test.dev'), s2 = await register('s2@test.dev'); const admin = await makeAdmin();
    const it = await makeItem(owner.id);
    const c1 = (await request(app).post('/api/claims').set(auth(s1.token)).send(claimBody(it._id))).body.claim;
    const c2 = (await request(app).post('/api/claims').set(auth(s2.token)).send(claimBody(it._id))).body.claim;
    return { it, c1, c2, admin, s1, s2 };
  };
  const review = (admin, id, status) => request(app).patch(`/api/admin/claims/${id}`).set(auth(admin)).send({ status });

  test('approving one claim resolves the item and closes the rival claim', async () => {
    const { it, c1, c2, admin } = await setup();
    expect((await review(admin, c1._id, 'approved')).status).toBe(200);
    expect((await Item.findById(it._id)).status).toBe('resolved');
    expect((await Claim.findById(c2._id)).status).toBe('rejected');
  });
  test('a second approval for the same item is 409', async () => {
    const { c1, c2, admin } = await setup();
    await review(admin, c1._id, 'approved');
    expect((await review(admin, c2._id, 'approved')).status).toBe(409);
  });
  test('simultaneous approvals: exactly one succeeds', async () => {
    const { it, c1, c2, admin } = await setup();
    const res = await Promise.all([review(admin, c1._id, 'approved'), review(admin, c2._id, 'approved')]);
    expect(res.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await Claim.countDocuments({ itemId: it._id, status: 'approved' })).toBe(1);
  });
  test('rejecting the only pending claim reopens the item', async () => {
    const owner = await register('o@test.dev'), s1 = await register('s1@test.dev'); const admin = await makeAdmin(); const it = await makeItem(owner.id);
    const c = (await request(app).post('/api/claims').set(auth(s1.token)).send(claimBody(it._id))).body.claim;
    expect((await Item.findById(it._id)).status).toBe('claim_pending');
    expect((await review(admin, c._id, 'rejected')).status).toBe(200);
    expect((await Item.findById(it._id)).status).toBe('open');
  });
  test('an already-reviewed claim cannot be reviewed again (409)', async () => {
    const { c1, admin } = await setup();
    await review(admin, c1._id, 'rejected');
    expect((await review(admin, c1._id, 'approved')).status).toBe(409);
  });
  test('students cannot use admin endpoints (403)', async () => {
    const { c1, s1 } = await setup();
    expect((await review(s1.token, c1._id, 'approved')).status).toBe(403);
  });
});

describe('Bug F: item updates', () => {
  test('empty update is 400', async () => {
    const a = await register('a@test.dev'); const it = await makeItem(a.id);
    expect((await request(app).patch(`/api/items/${it._id}`).set(auth(a.token)).send({})).status).toBe(400);
  });
  test('cannot change ownership or listing type (400)', async () => {
    const a = await register('a@test.dev'), b = await register('b@test.dev'); const it = await makeItem(a.id);
    expect((await request(app).patch(`/api/items/${it._id}`).set(auth(a.token)).send({ reportedBy: b.id })).status).toBe(400);
    expect((await request(app).patch(`/api/items/${it._id}`).set(auth(a.token)).send({ listingType: 'lost' })).status).toBe(400);
  });
  test('students cannot change status (403); others cannot edit (403)', async () => {
    const a = await register('a@test.dev'), b = await register('b@test.dev'); const it = await makeItem(a.id);
    expect((await request(app).patch(`/api/items/${it._id}`).set(auth(a.token)).send({ status: 'resolved' })).status).toBe(403);
    expect((await request(app).patch(`/api/items/${it._id}`).set(auth(b.token)).send({ title: 'Hijacked title' })).status).toBe(403);
  });
  test('owner can edit an allowed field', async () => {
    const a = await register('a@test.dev'); const it = await makeItem(a.id);
    const r = await request(app).patch(`/api/items/${it._id}`).set(auth(a.token)).send({ title: 'Updated laptop title' });
    expect(r.status).toBe(200); expect(r.body.item.title).toBe('Updated laptop title');
  });
});

describe('Registration safety and image checks', () => {
  test('role in the request body is ignored', async () => {
    const r = await request(app).post('/api/auth/register').send({ name: 'Eve', email: 'eve@test.dev', password: PW, confirmPassword: PW, role: 'admin' });
    expect(r.body.user.role).toBe('student');
  });
  test('image type is detected from real bytes', () => {
    expect(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe('image/jpeg');
    expect(detectImageType(Buffer.from('<?php echo 1; ?>....'))).toBeNull();
  });
});

describe('Public home-page statistics', () => {
  test('anonymous visitors get counts only', async () => {
    const a = await register('a@test.dev');
    await makeItem(a.id, { listingType: 'lost', title: 'Lost black umbrella' });
    await makeItem(a.id, { listingType: 'found', title: 'Found steel bottle', status: 'resolved' });
    const r = await request(app).get('/api/stats/public');
    expect(r.status).toBe(200);
    expect(r.body.stats).toEqual({ total: 2, lost: 1, found: 1, resolved: 1 });
    expect(JSON.stringify(r.body)).not.toMatch(/email|name|password/i);
  });
});
