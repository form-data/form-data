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
