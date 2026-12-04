// Integration tests: need a running PostgreSQL. They use TEST_DATABASE_URL and wipe its tables.
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL || 'postgres://sweety:sweety@localhost:5432/sweety_test';
process.env.JWT_SECRET = 'test-secret';

const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db');
const migrate = require('../src/migrate');

async function signup(email = 'a@example.com') {
  const res = await request(app).post('/auth/register').send({ name: 'Test', email, password: 'password123' });
  return res.body.token;
}
const auth = (token) => ({ Authorization: `Bearer ${token}` });
const addReading = (token, body) => request(app).post('/readings').set(auth(token)).send(body);

beforeAll(async () => { await migrate(); });
beforeEach(async () => { await db.query('TRUNCATE readings, users RESTART IDENTITY CASCADE'); });
afterAll(async () => { await db.pool.end(); });

describe('auth', () => {
  test('stores a bcrypt hash, never the plain password', async () => {
    await signup();
    const { rows } = await db.query('SELECT password_hash FROM users');
    expect(rows[0].password_hash).not.toContain('password123');
    expect(rows[0].password_hash.startsWith('$2')).toBe(true);
  });

  test('rejects a duplicate email', async () => {
    await signup();
    const res = await request(app).post('/auth/register').send({ name: 'T', email: 'A@example.com', password: 'password123' });
    expect(res.status).toBe(409);
  });

  test('logs in with correct credentials and rejects wrong ones', async () => {
    await signup();
    const good = await request(app).post('/auth/login').send({ email: 'a@example.com', password: 'password123' });
    expect(good.status).toBe(200);
    expect(good.body.token).toBeTruthy();
    const bad = await request(app).post('/auth/login').send({ email: 'a@example.com', password: 'nope-nope' });
    expect(bad.status).toBe(401);
  });

  test('readings require a token', async () => {
    const res = await request(app).get('/readings');
    expect(res.status).toBe(401);
  });
});

describe('readings', () => {
  test('creates, lists, edits and deletes a reading', async () => {
    const token = await signup();
    const created = await addReading(token, { date: '2026-01-10', slot: 'morning', value: 110 });
    expect(created.status).toBe(201);

    const list = await request(app).get('/readings').set(auth(token));
    expect(list.body.total).toBe(1);

    const edited = await request(app).put(`/readings/${created.body.id}`).set(auth(token))
      .send({ date: '2026-01-10', slot: 'morning', value: 125 });
    expect(edited.status).toBe(200);
    expect(edited.body.value).toBe(125);

    const del = await request(app).delete(`/readings/${created.body.id}`).set(auth(token));
    expect(del.status).toBe(204);
  });

  test('returns the exact validation messages', async () => {
    const token = await signup();
    let res = await addReading(token, { date: '2026-01-10', slot: 'morning' });
    expect(res.body.error).toBe('Please enter a glucose value.');
    res = await addReading(token, { date: '2026-01-10', slot: 'morning', value: 700 });
    expect(res.body.error).toBe('Value must be between 40 and 600 mg/dl.');
    res = await addReading(token, { date: '2999-01-01', slot: 'morning', value: 100 });
    expect(res.body.error).toBe('Date cannot be in the future.');

    await addReading(token, { date: '2026-01-10', slot: 'after_lunch', value: 100 });
    res = await addReading(token, { date: '2026-01-10', slot: 'after_lunch', value: 110 });
    expect(res.body.error).toBe('You already have an After lunch reading for this date.');
  });

  test('allows at most 4 readings per day', async () => {
    const token = await signup();
    for (const slot of ['morning', 'after_breakfast', 'after_lunch', 'after_dinner']) {
      expect((await addReading(token, { date: '2026-01-10', slot, value: 100 })).status).toBe(201);
    }
    const res = await addReading(token, { date: '2026-01-10', slot: 'morning', value: 100 });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('You can add only 4 readings per day.');
  });

  test('editing a reading to keep its own slot is allowed, to a taken slot is not', async () => {
    const token = await signup();
    const a = await addReading(token, { date: '2026-01-10', slot: 'morning', value: 100 });
    await addReading(token, { date: '2026-01-10', slot: 'after_lunch', value: 100 });
    const same = await request(app).put(`/readings/${a.body.id}`).set(auth(token))
      .send({ date: '2026-01-10', slot: 'morning', value: 101 });
    expect(same.status).toBe(200);
    const clash = await request(app).put(`/readings/${a.body.id}`).set(auth(token))
      .send({ date: '2026-01-10', slot: 'after_lunch', value: 101 });
    expect(clash.status).toBe(400);
  });

  test("users cannot see, edit or delete each other's readings", async () => {
    const alice = await signup('alice@example.com');
    const bob = await signup('bob@example.com');
    const r = await addReading(alice, { date: '2026-01-10', slot: 'morning', value: 100 });

    const bobList = await request(app).get('/readings').set(auth(bob));
    expect(bobList.body.total).toBe(0);
    const bobEdit = await request(app).put(`/readings/${r.body.id}`).set(auth(bob))
      .send({ date: '2026-01-10', slot: 'morning', value: 999 });
    expect(bobEdit.status).toBe(404);
    const bobDelete = await request(app).delete(`/readings/${r.body.id}`).set(auth(bob));
    expect(bobDelete.status).toBe(404);
  });

  test('paginates', async () => {
    const token = await signup();
    for (const day of ['01', '02', '03']) {
      await addReading(token, { date: `2026-01-${day}`, slot: 'morning', value: 100 });
    }
    const res = await request(app).get('/readings?page=2&limit=2').set(auth(token));
    expect(res.body).toMatchObject({ page: 2, limit: 2, total: 3, totalPages: 2 });
    expect(res.body.data).toHaveLength(1);
  });
});

describe('reports', () => {
  async function seedReports(token) {
    const rows = [
      ['2026-09-10', 'morning', 100],   // previous month
      ['2026-09-20', 'after_lunch', 201],
      ['2026-10-01', 'morning', 90],    // this month
      ['2026-10-15', 'morning', 110],
      ['2026-10-15', 'after_dinner', 151],
    ];
    for (const [date, slot, value] of rows) await addReading(token, { date, slot, value });
  }

  test('daily report shows stats and lists each reading with its slot', async () => {
    const token = await signup();
    await seedReports(token);
    const res = await request(app).get('/reports/daily?date=2026-10-15').set(auth(token));
    expect(res.body).toMatchObject({ count: 2, highest: 151, lowest: 110, average: 130.5, from: '2026-10-15', to: '2026-10-15' });
    expect(res.body.readings.map((r) => r.slot)).toEqual(['morning', 'after_dinner']);
  });

  test('month-to-date covers the 1st through the selected date', async () => {
    const token = await signup();
    await seedReports(token);
    const res = await request(app).get('/reports/month-to-date?date=2026-10-15').set(auth(token));
    expect(res.body).toMatchObject({ count: 3, highest: 151, lowest: 90, average: 117, from: '2026-10-01', to: '2026-10-15' });
  });

  test('monthly covers the whole previous month', async () => {
    const token = await signup();
    await seedReports(token);
    const res = await request(app).get('/reports/monthly?date=2026-10-15').set(auth(token));
    expect(res.body).toMatchObject({ count: 2, highest: 201, lowest: 100, average: 150.5, from: '2026-09-01', to: '2026-09-30' });
  });

  test('empty range returns count 0 and null stats', async () => {
    const token = await signup();
    const res = await request(app).get('/reports/daily?date=2026-10-15').set(auth(token));
    expect(res.body).toMatchObject({ count: 0, highest: null, lowest: null, average: null, readings: [] });
  });

  test('average is rounded to 1 decimal', async () => {
    const token = await signup();
    for (const [slot, value] of [['morning', 100], ['after_breakfast', 101], ['after_lunch', 101]]) {
      await addReading(token, { date: '2026-10-15', slot, value });
    }
    const res = await request(app).get('/reports/daily?date=2026-10-15').set(auth(token));
    expect(res.body.average).toBe(100.7);
  });
});
