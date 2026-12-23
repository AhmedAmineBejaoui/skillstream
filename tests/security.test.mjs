import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const state = { queries: [], stripeCalls: [], query: async () => { throw new Error('Unexpected DB query'); } };
globalThis.__skillSecurityTest = state;
const schemaNames = ['loginSchema','registerSchema','requestPasswordResetSchema','resetPasswordSchema','blogPostSchema','testimonialSchema','newsletterSubscribeSchema','newsletterEmailSchema','newsletterPreferenceSchema','newsletterCampaignSchema'];
const noop = 'export default (...args) => (...inner) => {};';
const mocks = {
  express: 'const express = () => ({}); express.static = () => () => {}; export default express; export const Request = {}, Response = {}, NextFunction = {};',
  cors: noop, helmet: noop, 'express-rate-limit': noop,
  'swagger-ui-express': 'export default {serve: () => {}, setup: () => () => {}};',
  jsonwebtoken: 'export default {verify: () => ({userId: 11})};',
  mysql2: 'export const ResultSetHeader = {};',
  '@shared/schema': schemaNames.map(name => 'export const ' + name + ' = {};').join('\n'),
  './middleware/validation': 'export const validate = () => () => {};',
  './middleware/upload': 'export const uploadAvatar = {single: () => () => {}};',
  './middleware/cache': 'export const cacheMiddleware = () => {};',
  './routes.progress': 'export default () => {};',
  './routes.assessments': 'export default () => {};',
  './docs/swagger': 'export const swaggerSpec = {};',
  './services/content.service': 'export const contentService = {};',
  './services/newsletter.service': 'export const newsletterService = {};',
  './services/courses.service': 'export const coursesService = {};',
  './services/certificates.service': 'export const certificatesService = {};',
  './services/cart.service': 'export const cartService = {};',
  './cart.service': 'export const cartService = {};',
  './payments/stripe.service': `export async function retrievePaymentIntent(id) {
    globalThis.__skillSecurityTest.stripeCalls.push(id);
    return {status: globalThis.__skillSecurityTest.intentStatus};
  } export const createPaymentIntent = () => {throw Error('Unexpected Stripe call')};`,
  '../utils/bcrypt': 'export const hashPassword = async () => "synthetic-hash"; export const verifyPassword = async () => true;',
  '../utils/jwt': 'export const generateTokens = () => ({}); export const verifyRefreshToken = () => ({});',
  '../db': `export const pool = { query: async (sql, values) => {
    const state = globalThis.__skillSecurityTest;
    state.queries.push([sql, values]); return state.query(sql, values);
  }};`,
  './db': `export const pool = {query: async () => {throw Error('Unexpected route DB query')}};`
};
const hook = registerHooks({
  resolve(specifier, context, next) {
    // Map service integrations to in-memory fixtures; never load live DB, mail or payment code.
    if (Object.hasOwn(mocks, specifier)) {
      return { url: 'data:text/javascript,' + encodeURIComponent(mocks[specifier]), shortCircuit: true };
    }
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !specifier.endsWith('.ts')) {
      const candidate = new URL(specifier + '.ts', context.parentURL);
      if (existsSync(fileURLToPath(candidate))) return next(candidate.href, context);
    }
    return next(specifier, context);
  }
});
const { requestLog } = await import('../server/middleware/request-log.ts');
const { errorHandler } = await import('../server/middleware/error.ts');
const { ApiError } = await import('../server/utils/errors.ts');
const { authService } = await import('../server/services/auth.service.ts');
const { ordersService } = await import('../server/services/orders.service.ts');
const { authenticate, authorize } = await import('../server/middleware/auth.ts');
const { registerRoutes } = await import('../server/routes.ts');
hook.deregister();

function response() {
  return { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}
function reset(query) {
  state.queries.length = 0;
  state.stripeCalls.length = 0;
  state.query = query;
}

test('API request log excludes raw URLs, response bodies and sensitive metadata', () => {
  let finish;
  const req = {method:'GET',path:'/api/orders/marker',originalUrl:'/api/orders/marker?token=PRIVATE',route:{path:'/api/orders/:orderId'}};
  const json = () => ({ token: 'PRIVATE' });
  const res = {statusCode:200,json,on:(event,callback) => {assert.equal(event,'finish'); finish=callback;}};
  const logs = [];
  const old = console.log;
  let next = false;
  try {
    console.log = line => logs.push(line);
    requestLog(req, res, () => {next=true;});
    assert.equal(res.json, json);
    finish();
    assert.equal(next, true);
    assert.match(logs[0], /^GET \/api\/orders\/:orderId 200 in \d+ms$/);
    assert.doesNotMatch(logs[0], /marker|PRIVATE|token/);
  } finally { console.log=old; }
});

test('unmatched and non-API requests never log a raw path or method', () => {
  const logs=[];
  const old=console.log;
  try {
    console.log=line=>logs.push(line);
    for (const path of ['/api/raw-value','/unrelated']) {
      requestLog({method:'unknown\nforged',path},{statusCode:404,on:(_event,fn)=>fn()},()=>{});
    }
    assert.equal(logs.length,1);
    assert.match(logs[0],/^OTHER \/api 404/);
  } finally {console.log=old;}
});

test('unknown server errors hide driver metadata and raw path in response and logs', () => {
  const req={originalUrl:'/api?secret=PRIVATE',route:{path:'/api/orders/:orderId'}};
  const logs=[];
  const old=console.error;
  const res=response();
  try {
    console.error=line=>logs.push(line);
    errorHandler({status:500,code:'SQL_PRIVATE',message:'PRIVATE',details:{secret:'PRIVATE'}},req,res,()=>assert.fail('unexpected next'));
    assert.equal(res.statusCode,500);
    assert.equal(res.body.error.code,'INTERNAL_SERVER_ERROR');
    assert.equal(res.body.error.message,'Internal Server Error');
    assert.equal(res.body.error.details,null);
    assert.doesNotMatch(JSON.stringify(res.body)+logs.join(' '),/PRIVATE|secret=/);
  } finally {console.error=old;}
});

test('retains client-facing typed errors and handles invalid status and sent headers safely', () => {
  const req={};
  let res=response();
  errorHandler(new ApiError(404,'COURSE_NOT_FOUND','Course not found'),req,res,()=>assert.fail());
  assert.equal(res.statusCode,404);
  assert.equal(res.body.error.message,'Course not found');
  res=response();
  errorHandler({status:413,message:'PRIVATE'},req,res,()=>assert.fail());
  assert.equal(res.statusCode,413);
  assert.equal(res.body.error.message,'Invalid request');
  res=response();
  errorHandler({status:999},req,res,()=>assert.fail());
  assert.equal(res.statusCode,500);
  let nextError;
  errorHandler(new Error('PRIVATE'),req,{headersSent:true},err=>{nextError=err;});
  assert.ok(nextError instanceof Error);
  assert.doesNotMatch(nextError.message,/PRIVATE/);
});

test('registration service never persists a caller-supplied privileged role', async () => {
  reset(async sql => sql.startsWith('INSERT') ? [{insertId:7}] : sql.includes('WHERE email') ? [[]] : [[{id:7}]]);
  await authService.register({firstName:'Test',lastName:'User',email:'example@example.invalid',password:'synthetic',confirmPassword:'synthetic',role:'admin'});
  const insert=state.queries.find(([sql])=>sql.startsWith('INSERT'));
  assert.equal(insert[1].at(-1),'student');
  const schema=readFileSync(new URL('../shared/schema.ts',import.meta.url),'utf8');
  assert.match(schema,/role: z\.literal\('student'\)\.optional\(\)/);
});

test('foreign order cannot reach Stripe or mutate data', async () => {
  reset(async ()=>[[]]);
  await assert.rejects(ordersService.confirmPayment(11,42),{status:404});
  assert.equal(state.queries.length,1);
  assert.match(state.queries[0][0],/WHERE id = \? AND user_id = \?/);
  assert.deepEqual(state.queries[0][1],[42,11]);
  assert.deepEqual(state.stripeCalls,[]);
});

test('invalid order id fails before database access', async () => {
  reset(async()=>{throw Error('unexpected query');});
  for(const id of [NaN,-1,1.5,Infinity]) await assert.rejects(ordersService.confirmPayment(11,id),{status:400});
  assert.equal(state.queries.length,0);
});

test('owner pending and successful confirmations preserve existing behavior with synthetic Stripe responses', async () => {
  const order={user_id:11,payment_transaction_id:'synthetic-intent'};
  state.intentStatus='requires_payment_method';
  reset(async()=>[[order]]);
  assert.deepEqual(await ordersService.confirmPayment(11,42),{status:'requires_payment_method',enrolledCourses:[]});
  assert.equal(state.queries.length,1);
  state.intentStatus='succeeded';
  reset(async sql=>sql.startsWith('SELECT *')?[[order]]:sql.startsWith('SELECT course_id')?[[{course_id:3}]]:[{}]);
  assert.deepEqual(await ordersService.confirmPayment(11,42),{status:'completed',enrolledCourses:[3]});
  assert.deepEqual(state.stripeCalls,['synthetic-intent']);
  assert.match(state.queries[1][0],/WHERE id = \? AND user_id = \?/);
  assert.deepEqual(state.queries[1][1],[42,11]);
});

test('admin-only content and campaign routes guard before validation and business calls', async () => {
  const entries=[];
  const app={set(){},use(){},get(){},put(){},delete(){},post(path,...handlers){entries.push({path,handlers});}};
  await registerRoutes(app);
  for(const path of ['/api/blog','/api/newsletter/campaign']){
    const {handlers}=entries.find(entry=>entry.path===path);
    assert.equal(handlers[0],authenticate);
    for(const role of ['student','instructor']){
      const res=response();
      handlers[1]({user:{role}},res,()=>assert.fail('role allowed'));
      assert.equal(res.statusCode,403);
    }
    const res=response();
    handlers[1]({},res,()=>assert.fail('anonymous allowed'));
    assert.equal(res.statusCode,401);
    let allowed=false;
    handlers[1]({user:{role:'admin'}},response(),()=>{allowed=true;});
    assert.equal(allowed,true);
  }
  const {handlers}=entries.find(entry=>entry.path==='/api/orders/:orderId/confirm-payment');
  assert.equal(handlers[0],authenticate);
  reset(async()=>[[]]);
  let error;
  await handlers[1]({user:{id:11},params:{orderId:'42'}},response(),err=>{error=err;});
  assert.equal(error.status,404);
  assert.deepEqual(state.queries[0][1],[42,11]);
});
