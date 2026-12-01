const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const vm = require('node:vm');
const js = ts.transpileModule(fs.readFileSync('src/app/core/password-policy.ts', 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
const sandbox = {exports: {}, TextEncoder};
vm.runInNewContext(js, sandbox);
const {passwordValid, passwordRequirements} = sandbox.exports;
test('acepta clave válida y Unicode', () => {
  assert.ok(passwordValid('CafeSeguro42!'));
  assert.ok(passwordValid('ÑandúSeguro42!'));
});
test('rechaza cada requisito faltante', () => {
  for (const value of ['Aa1!', 'cafeseguro42!', 'CAFESEGURO42!', 'CafeSeguro!!', 'CafeSeguro42', 'CafeSeguro42!'+String.fromCharCode(0)]) assert.equal(passwordValid(value), false);
});
test('comprueba bytes UTF-8', () => {
  assert.ok(passwordValid('Aa1!'+'x'.repeat(68)));
  assert.equal(passwordValid('Aa1!'+'é'.repeat(35)), false);
});
test('requiere confirmar y cambiar la clave', () => {
  assert.equal(passwordValid('CafeSeguro42!', 'CafeSeguro42!', 'CafeSeguro42!'), false);
  assert.equal(passwordValid('CafeSeguro42!', 'Anterior42!', 'distinta'), false);
  assert.ok(passwordValid('CafeSeguro42!', 'Anterior42!', 'CafeSeguro42!'));
  assert.equal(passwordRequirements('', '', '').every(x => x.met), false);
});
