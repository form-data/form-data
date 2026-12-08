'use strict';

var Buffer = require('safe-buffer').Buffer; // eslint-disable-line no-shadow
var Readable = require('stream').Readable;

var common = require('../common');
var assert = common.assert;

var FormData = require(common.dir.lib + '/form_data');

(function testFieldNameCRLFInjection() {
  var form = new FormData();
  form.append('email"\r\nX-Injected: true\r\nfake="', 'user@example.com');

  var output = form.getBuffer().toString();

  assert.equal(output.indexOf('X-Injected: true\r\n'), -1, 'CRLF in a field name must not produce an injected header line');
  assert.notEqual(output.indexOf('%0D%0A'), -1, 'CR/LF in a field name must be escaped');
  assert.notEqual(output.indexOf('%22'), -1, 'a `"` in a field name must be escaped');
}());

(function testFilenameCRLFInjection() {
  var form = new FormData();
  form.append('file', Buffer.from('x'), { filename: 'a"\r\nX-Injected: yes\r\nb"' });

  var output = form.getBuffer().toString();

  assert.equal(output.indexOf('X-Injected: yes\r\n'), -1, 'CRLF in a filename must not produce an injected header line');
  assert.notEqual(output.indexOf('filename="a%22%0D%0A'), -1, 'CR/LF/`"` in a filename must be escaped');
}());

(function testFieldNameBoundarySmuggling() {
  var form = new FormData();
  var boundary = form.getBoundary();

  form.append('username"\r\n\r\nlegit_user\r\n--' + boundary + '\r\nContent-Disposition: form-data; name="is_admin"\r\n\r\ntrue\r\n--' + boundary + '\r\nContent-Disposition: form-data; name="fake', 'ignored_value');

  var output = form.getBuffer().toString();
  var headerLines = output.split('\r\n').filter(function (line) {
    return line.indexOf('Content-Disposition') === 0;
  });

  assert.equal(output.indexOf('name="is_admin"'), -1, 'a CRLF-laden field name must not smuggle an extra part');
  assert.equal(headerLines.length, 1, 'the whole field name must stay on one header line, smuggling no extra parts');
}());

(function testOrdinaryFieldNamePreserved() {
  var form = new FormData();
  form.append('items[0]', 'value');

  var output = form.getBuffer().toString();

  assert.notEqual(output.indexOf('name="items[0]"'), -1, 'a field name without control characters must be unchanged');
}());

/**
 * @param {object} options - `append` options
 * @param {*} value - the part value
 * @param {string} expectedLine - the escaped header line the part must contain
 * @param {string} message - assertion message
 */
function assertEscaped(options, value, expectedLine, message) {
  var form = new FormData();
  form.append('field', value, options);

  var lines = form._streams[0].split('\r\n');

  assert.notEqual(lines.indexOf(expectedLine), -1, message + ': CR/LF must be escaped in the header line');
  lines.forEach(function (line) {
    assert.ok(!(/[\r\n]/).test(line), message + ': no header line may contain CR or LF');
    assert.notEqual(line.indexOf('X-Injected'), 0, message + ': no header line may be injected');
  });
}

(function testContentTypeCRLFInjection() {
  var value = Buffer.from('x');

  assertEscaped({ contentType: 'text/plain\r\nX-Injected: 1' }, value, 'Content-Type: text/plain%0D%0AX-Injected: 1', 'CRLF in contentType');
  assertEscaped({ contentType: 'text/plain\rX-Injected: 1' }, value, 'Content-Type: text/plain%0DX-Injected: 1', 'a bare CR in contentType');
  assertEscaped({ contentType: 'text/plain\nX-Injected: 1' }, value, 'Content-Type: text/plain%0AX-Injected: 1', 'a bare LF in contentType');
  assertEscaped(
    { contentType: ['text/plain', 'charset=utf-8\r\nX-Injected: 1'] },
    value,
    'Content-Type: text/plain; charset=utf-8%0D%0AX-Injected: 1',
    'CRLF in an array contentType'
  );
  assertEscaped(
    { contentType: { toString: function () { return 'text/plain\r\nX-Injected: 1'; } } },
    value,
    'Content-Type: text/plain%0D%0AX-Injected: 1',
    'CRLF in a contentType object\'s string form'
  );
}());

(function testContentTypeBoundarySmuggling() {
  var form = new FormData();
  var boundary = form.getBoundary();

  form.append('a', 'x', {
    contentType: 'text/plain\r\n\r\nev\r\n--' + boundary + '\r\nContent-Disposition: form-data; name="admin"\r\n\r\ntrue\r\n--zz',
  });

  var lines = form.getBuffer().toString().split('\r\n');
  var boundaryLines = lines.filter(function (line) {
    return line.indexOf('--' + boundary) === 0;
  });

  assert.equal(lines.indexOf('Content-Disposition: form-data; name="admin"'), -1, 'a CRLF-laden contentType must not smuggle an extra part');
  assert.deepEqual(boundaryLines, ['--' + boundary, '--' + boundary + '--'], 'only the real part and closing boundaries may appear');
}());

(function testHttpResponseContentTypeCRLFInjection() {
  var response = new Readable();
  response.httpVersion = '1.1';
  response.headers = { 'content-type': 'text/plain\r\nX-Injected: 1' };
  response.client = { _httpMessage: { path: '/file.txt' } };

  assertEscaped({}, response, 'Content-Type: text/plain%0D%0AX-Injected: 1', 'CRLF in an http response content type');
}());

(function testHeaderObjectCRLFInjection() {
  var value = Buffer.from('x');

  assertEscaped({ header: { 'X-Custom': 'a\r\nX-Injected: 1' } }, value, 'X-Custom: a%0D%0AX-Injected: 1', 'CRLF in a header object value');
  assertEscaped({ header: { 'X-Custom': ['a', 'b\r\nX-Injected: 1'] } }, value, 'X-Custom: a; b%0D%0AX-Injected: 1', 'CRLF in a header object array value');
  assertEscaped({ header: { 'X-Custom: a\r\nX-Injected': '1' } }, value, 'X-Custom: a%0D%0AX-Injected: 1', 'CRLF in a header object name');
}());

(function testOrdinaryContentTypeAndHeadersPreserved() {
  var form = new FormData();
  form.append('file', Buffer.from('x'), {
    filename: 'a.txt',
    contentType: ['text/plain', 'charset=utf-8'],
    header: { 'X-Custom': ['a', 'b'] },
  });

  var output = form.getBuffer().toString();

  assert.notEqual(output.indexOf('\r\nContent-Type: text/plain; charset=utf-8\r\n'), -1, 'an ordinary array contentType must be unchanged');
  assert.notEqual(output.indexOf('\r\nX-Custom: a; b\r\n'), -1, 'ordinary custom headers must be unchanged');
}());

(function testQuotedContentTypeParameterPreserved() {
  var form = new FormData();
  form.append('file', Buffer.from('x'), { contentType: 'text/plain; charset="utf-8"' });

  assert.notEqual(form.getBuffer().toString().indexOf('\r\nContent-Type: text/plain; charset="utf-8"\r\n'), -1, 'a quoted media type parameter must be unchanged');
}());
