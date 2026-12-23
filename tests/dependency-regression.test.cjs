const test = require('node:test');
const assert = require('node:assert/strict');
const proxyaddr = require('proxy-addr');
const spawn = require('cross-spawn');

test('proxy address matcher does not trust unrelated IPs for mapped-prefix configuration', () => {
  // Local synthetic IP fixtures only. No sockets or network calls.
  const trusted = proxyaddr.compile('10.0.0.0/8');
  assert.equal(trusted('10.1.2.3'), true);
  assert.equal(trusted('192.0.2.1'), false);
  const mapped = proxyaddr.compile('::ffff:10.0.0.0/104');
  assert.equal(mapped('::ffff:10.1.2.3'), true);
  assert.equal(mapped('192.0.2.1'), false);
  const malformed = proxyaddr.compile('::ffff:10.0.0.0/8');
  assert.equal(malformed('192.0.2.1'), false);
});

test('cross-spawn can still invoke a harmless local Node process without a shell', () => {
  const child = spawn.sync(process.execPath, ['-e', 'process.stdout.write("dependency smoke")'], {
    encoding: 'utf8', shell: false, timeout: 10000
  });
  assert.equal(child.status, 0);
  assert.equal(child.stdout, 'dependency smoke');
});

test('real Zod registration schema permits only student or omitted role', async () => {
  const { registerSchema } = await import('../shared/schema.ts');
  const fixture = {firstName:'Fixture',lastName:'User',email:'fixture@example.invalid',
    password:'synthetic-password',confirmPassword:'synthetic-password'};
  assert.equal(registerSchema.safeParse(fixture).success,true);
  assert.equal(registerSchema.safeParse({...fixture,role:'student'}).success,true);
  for(const role of ['admin','instructor']) assert.equal(registerSchema.safeParse({...fixture,role}).success,false);
});
