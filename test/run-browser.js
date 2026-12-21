'use strict';

var test = require('tape');
var FormData = require('../lib/browser.js');
var form = new FormData();

var failed = false;
test.onFailure(function () { failed = true; });
test.onFinish(function () { process.exit(failed ? 1 : 0); }); // eslint-disable-line no-process-exit

test('being nice to browser-like environments', function (t) {
  t.plan(3);
  t.notEqual(typeof FormData, 'undefined', 'FormData should be defined');
  t.equal(typeof form, 'object', 'FormData instance should be object');
  t.equal(typeof form.append, 'function', 'FormData instance should have `append` method');
});
