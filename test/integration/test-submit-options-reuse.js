'use strict';

var assert = require('assert');
var http = require('http');
var FormData = require('../../');

var expected = [];
var received = 0;
var completed = 0;

var server = http.createServer(function (req, res) {
  var submission = expected[received];
  var body = '';
  received += 1;

  assert.strictEqual(req.method, submission.method);
  assert.strictEqual(req.url, '/upload');
  assert.strictEqual(req.headers['content-type'], submission.contentType);
  assert.strictEqual(req.headers['x-test-header'], submission.customHeader);

  req.setEncoding('utf8');
  req.on('data', function (chunk) {
    body += chunk;
  });
  req.on('end', function () {
    assert.strictEqual(body, submission.body);
    res.end('ok');
  });
});

server.listen(0, '127.0.0.1', function () {
  var options = {
    host: '127.0.0.1',
    port: server.address().port,
    path: '/upload'
  };
  var headers = { 'X-Test-Header': 'custom' };
  var cases = [
    options,
    Object.assign({}, options, { method: 'put', headers: headers }),
    Object.freeze(Object.assign({}, options, { headers: Object.freeze({}) }))
  ];

  var runCase = function () {
    if (!cases.length) {
      server.close();
      return;
    }

    var params = cases.shift();
    var original = JSON.parse(JSON.stringify(params));
    var originalHeaders = params.headers;
    var submissions = 0;

    var submit = function () {
      var form = new FormData();
      form.setBoundary('submit-options-boundary-' + completed);
      form.append('field', 'value-' + completed);

      expected.push({
        method: (params.method || 'post').toUpperCase(),
        contentType: 'multipart/form-data; boundary=' + form.getBoundary(),
        customHeader: params.headers && params.headers['X-Test-Header'],
        body: form.getBuffer().toString()
      });

      var request = form.submit(params, function (err, res) {
        assert.ifError(err);
        assert.strictEqual(res.statusCode, 200);
        res.resume();
        res.on('end', function () {
          completed += 1;
          submissions += 1;
          if (submissions < 2) {
            submit();
          } else {
            assert.deepStrictEqual(params, original);
            assert.strictEqual(params.headers, originalHeaders);
            runCase();
          }
        });
      });

      assert.ok(request instanceof http.ClientRequest);
    };

    submit();
  };

  runCase();
});

process.on('exit', function (code) {
  if (code !== 0) {
    return;
  }
  assert.strictEqual(received, 6);
  assert.strictEqual(completed, 6);
});
