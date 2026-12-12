const request = require('supertest');
const { app, registerUser } = require('./helpers');

describe('POST /api/auth/register', () => {
  it('creates an account and returns a token without the password', async () => {
    const { token, user } = await registerUser('donor');
    expect(token).toEqual(expect.any(String));
    expect(user.role).toBe('donor');
    expect(user.password).toBeUndefined();
  });

  it('rejects a duplicate email with 409', async () => {
    const { payload } = await registerUser('ngo');
    const res = await request(app).post('/api/auth/register').send(payload);
    expect(res.status).toBe(409);
  });

  it('lists every invalid field', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: '',
      email: 'not-an-email',
      password: 'short',
      role: 'admin',
      organization: 'X',
      phone: '12345',
      city: 'Jaipur',
    });
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password', 'role', 'phone']));
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with the right password', async () => {
    const { payload } = await registerUser('donor');
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: payload.email.toUpperCase(), password: payload.password });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('returns the same 401 for a wrong password and an unknown email', async () => {
    const { payload } = await registerUser('donor');
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: payload.email, password: 'wrongpass1' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrongpass1' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });
});

describe('GET /api/auth/me', () => {
  it('needs a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('rejects a tampered token', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer abc.def.ghi');
    expect(res.status).toBe(401);
  });

  it('returns the logged-in user', async () => {
    const { token, user } = await registerUser('ngo');
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user._id).toBe(user._id);
  });
});
