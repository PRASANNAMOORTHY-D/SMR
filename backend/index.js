import cors from 'cors';
import express from 'express'; import http from 'http'; import fs from 'fs';
import pg from 'pg'; import bcrypt from 'bcryptjs'; import jwt from 'jsonwebtoken';
import cookies from 'cookie-parser'; import { Server } from 'socket.io';


const { JWT_SECRET: secret, ADMIN_PASSWORD, DATABASE_URL } = process.env;
if (!secret || !ADMIN_PASSWORD) throw new Error('Set JWT_SECRET and ADMIN_PASSWORD in .env');
const db = new pg.Pool({ connectionString: DATABASE_URL });
await db.query(fs.readFileSync(new URL('../database/schema.sql', import.meta.url), 'utf8'));
await db.query(`INSERT INTO users(username,password,role) VALUES('admin',$1,'admin') ON CONFLICT DO NOTHING`,
  [await bcrypt.hash(ADMIN_PASSWORD, 10)]);

const party = ['name','phone','address','payment_details','opening_balance'];
const tables = { sellers: party, buyers: party, products: ['name','unit','category'], charges: ['name'] };

const FRONTEND_URL = 'https://smr-website-beta.vercel.app';

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: FRONTEND_URL,
    credentials: true
  }
});
app.use(cors({
  origin: FRONTEND_URL,
  credentials: true
}));

app.use(express.json(), cookies());
const read = t => { try { return jwt.verify(t, secret); } catch { return null; } };
const auth = (...roles) => (req, res, next) => {
  req.user = read(req.cookies.token);
  if (!req.user) return res.status(401).json({ error: 'Sign in again' });
  if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ error: 'Your role cannot do this' });
  next();
};
const log = (u, a) => db.query('INSERT INTO audit_log(user_id,action) VALUES($1,$2)', [u.id, a]);

app.post('/api/login', async (req, res) => {
  const { rows: [u] } = await db.query('SELECT * FROM users WHERE username=$1', [req.body.username]);
  if (!u || !await bcrypt.compare(String(req.body.password), u.password))
    return res.status(401).json({ error: 'Wrong username or password' });
  const user = { id: u.id, username: u.username, role: u.role };
  res.cookie('token', jwt.sign(user, secret, { expiresIn: '8h' }),
    {
  httpOnly: true,
  sameSite: 'none',
  secure: true
}).json(user);
});
app.post('/api/logout', (req, res) =>
  res.clearCookie('token', {
    httpOnly: true,
    sameSite: 'none',
    secure: true
  }).json({})
);
app.get('/api/me', auth(), (req, res) => res.json(req.user));
app.post('/api/users', auth('admin'), async (req, res) => {
  const { username, password, role } = req.body;
  if (!username?.trim() || !(password?.length >= 8)) return res.status(400).json({ error: 'Enter a username and a password of 8+ characters' });
  await db.query('INSERT INTO users(username,password,role) VALUES($1,$2,$3)', [username.trim(), await bcrypt.hash(password, 10), role]);
  await log(req.user, `created user ${username}`); io.emit('changed', 'users'); res.json({});
});
app.get('/api/users', auth('admin'), async (req, res) =>
  res.json((await db.query('SELECT id,username,role FROM users ORDER BY id')).rows));

app.param('table', (req, res, next, t) => Object.hasOwn(tables, t) ? next() : res.status(404).json({ error: 'Not found' }));
app.get('/api/:table', auth(), async (req, res) =>
  res.json((await db.query(`SELECT * FROM ${req.params.table} ORDER BY name`)).rows));
app.post('/api/:table', auth('admin','data_entry'), async (req, res) => {
  const t = req.params.table;
  if (!req.body.name?.trim()) return res.status(400).json({ error: 'Name is required' });
  const cols = tables[t].filter(c => req.body[c] && (c !== 'opening_balance' || req.user.role === 'admin'));
  await db.query(`INSERT INTO ${t}(${cols}) VALUES(${cols.map((_, i) => '$' + (i + 1))})`, cols.map(c => req.body[c]));
  await log(req.user, `added ${t}: ${req.body.name}`); io.emit('changed', t); res.json({});
});
app.use((e, req, res, next) => {
  console.error(e.message);
  res.status(400).json({ error: e.code === '23505' ? 'That name already exists' : 'Could not save. Check the values.' });
});
io.use((s, next) => next(read(s.handshake.headers.cookie?.match(/token=([^;]+)/)?.[1]) ? undefined : new Error('auth')));
const PORT = process.env.PORT || 4000;

server.listen(PORT, '0.0.0.0', () => {
  console.log(`API running on port ${PORT}`);
});
