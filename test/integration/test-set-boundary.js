'use strict';

var common = require('../common');
var assert = common.assert;

var FormData = require(common.dir.lib + '/form_data');

(function testSetBoundary() {
  var userBoundary = '---something';
  var form = new FormData();
  form.setBoundary(userBoundary);

  assert.equal(form.getBoundary(), userBoundary);
}());

(function testUniqueBoundaryPerFormAfterSet() {
  var userBoundary = '---something';
  var formA = new FormData();
  formA.setBoundary(userBoundary);

  var formB = new FormData();

  assert.equal(formA.getBoundary(), userBoundary);
  assert.notEqual(formA.getBoundary(), formB.getBoundary());
}());

(function testSetBoundaryWithNonString() {
  var form = new FormData();

  var invalidValues = [123, null, undefined, { value: 123 }, ['---something']];

  invalidValues.forEach(function (value) {
    assert.throws(function () {
      form.setBoundary(value);
    }, TypeError);
  });
}());

(function testSetBoundaryWithLineBreaks() {
  var invalidValues = ['a\rb', 'a\nb', 'x\r\nX-Injected: 1', '\r\n'];

  invalidValues.forEach(function (value) {
    var form = new FormData();
    assert.throws(function () {
      form.setBoundary(value);
    }, TypeError);
    assert.notEqual(form.getBoundary(), value, 'boundary is not set');

    assert.throws(function () {
      new FormData({ _boundary: value }); // eslint-disable-line no-new
    }, TypeError, 'constructor option throws');
  });
}());

(function testConstructorBoundaryOption() {
  var form = new FormData({ _boundary: '---something' });

  assert.equal(form.getBoundary(), '---something');
}());

(function testConstructorNonStringBoundaryWithLineBreaks() {
  var invalidValues = [
    ['x\r\nX-Injected: 1'],
    [['a', '\r\n']],
    Buffer.from('x\r\nX-Injected: 1'),
    { toString: function () { return 'x\r\nX-Injected: 1'; } }
  ];

  invalidValues.forEach(function (value) {
    assert.throws(function () {
      new FormData({ _boundary: value }); // eslint-disable-line no-new
    }, TypeError, 'constructor option throws');
  });
}());

(function testConstructorNonStringBoundaryIsStringified() {
  var form = new FormData({ _boundary: 12345 });

  assert.equal(form.getBoundary(), '12345');
  assert.equal(form.getHeaders()['content-type'], 'multipart/form-data; boundary=12345');

  form.append('a', 'v');
  assert.equal(
    form.getBuffer().toString(),
    '--12345\r\nContent-Disposition: form-data; name="a"\r\n\r\nv\r\n--12345--\r\n'
  );
}());

(function testConstructorStatefulBoundaryIsReadOnce() {
  var calls = 0;
  var form = new FormData({
    _boundary: {
      toString: function () {
        calls += 1;
        return calls === 1 ? '---safe' : 'x\r\nX-Injected: 1';
      }
    }
  });

  assert.equal(form.getBoundary(), '---safe');
  assert.equal(form.getHeaders()['content-type'], 'multipart/form-data; boundary=---safe');
  assert.equal(calls, 1);
}());

(function testConstructorFalsyBoundaryIsGenerated() {
  [0, false, '', null, undefined].forEach(function (value) {
    var form = new FormData({ _boundary: value });

    assert.ok((/^-{26}[0-9a-f]{24}$/).test(form.getBoundary()), 'boundary is generated');
  });
}());
