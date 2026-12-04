const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db');
const migrate = require('../src/migrate');
const { findUnderloggedPatients } = require('../src/jobs/reminders');

const URL = process.env.TEST_DATABASE_URL || 'postgres://sweety:sweety@localhost:5432/sweety_test';
if (URL.endsWith('/sweety')) {
  throw new Error('Refusing to run integration tests against the development database.');
}

beforeAll(async () => {
  await migrate();
});

beforeEach(async () => {
  await db.query('TRUNCATE doctor_patients, readings, users RESTART IDENTITY CASCADE');
});

afterAll(async () => {
  await db.pool.end();
});

test('doctor can assign a patient by email and view their reports, while unassigned patients are blocked', async () => {
  const docRes = await request(app).post('/auth/register').send({
    name: 'Dr. Rao',
    email: 'rao@example.com',
    password: 'password123',
    role: 'doctor',
  });
  expect(docRes.status).toBe(201);
  expect(docRes.body.user.role).toBe('doctor');

  const patRes = await request(app).post('/auth/register').send({
    name: 'Asha',
    email: 'asha@example.com',
    password: 'password123',
  });
  expect(patRes.status).toBe(201);
  expect(patRes.body.user.role).toBe('patient');

  const docToken = docRes.body.token;
  const patToken = patRes.body.token;
  const patId = patRes.body.user.id;

  // Patient logs a reading
  await request(app)
    .post('/readings')
    .set('Authorization', `Bearer ${patToken}`)
    .send({ date: '2026-10-15', slot: 'morning', value: 108 })
    .expect(201);

  // Doctor cannot view unassigned patient's report
  await request(app)
    .get(`/doctor/patients/${patId}/reports/daily?date=2026-10-15`)
    .set('Authorization', `Bearer ${docToken}`)
    .expect(404);

  // Patient cannot access doctor endpoints
  await request(app)
    .get('/doctor/patients')
    .set('Authorization', `Bearer ${patToken}`)
    .expect(403);

  // Doctor assigns patient by email
  await request(app)
    .post('/doctor/patients')
    .set('Authorization', `Bearer ${docToken}`)
    .send({ email: 'asha@example.com' })
    .expect(201);

  // Doctor can now view the patient's daily report
  const rep = await request(app)
    .get(`/doctor/patients/${patId}/reports/daily?date=2026-10-15`)
    .set('Authorization', `Bearer ${docToken}`)
    .expect(200);
  expect(rep.body.count).toBe(1);
  expect(rep.body.average).toBe(108);

  // Reminder helper finds Asha with 1/4 readings on 2026-10-15 (and excludes the doctor)
  const underlogged = await findUnderloggedPatients('2026-10-15');
  expect(underlogged).toHaveLength(1);
  expect(underlogged[0].email).toBe('asha@example.com');
  expect(underlogged[0].count).toBe(1);
});
