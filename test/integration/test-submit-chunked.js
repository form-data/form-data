'use strict';

/*
 * custom `transfer-encoding` header passed to submit:
 * `content-length` can not be sent along with it
 * https://github.com/form-data/form-data/issues/387
 */
var common = require('../common');
var assert = common.assert;
var http = require('http');
var FormData = require(common.dir.lib + '/form_data');
var IncomingForm = require('formidable').IncomingForm;

var fieldsReceived = 0;

var server = http.createServer(function (req, res) {
  assert.strictEqual(req.headers['transfer-encoding'], 'chunked');
  assert.strictEqual(req.headers['content-length'], undefined);

  var form = new IncomingForm({ uploadDir: common.dir.tmp });

  form.parse(req);

  form
    .on('field', function (name, value) {
      common.actions.basicFormOnField(name, value);
      fieldsReceived += 1;
    })
    .on('end', common.actions.formOnEnd.bind(null, res));
});

server.listen(common.port, function () {
  var form = new FormData();

  form.append('my_field', 'my_value');

  // custom params object passed to submit
  form.submit({
    port: common.port,
    path: '/',
    headers: {
      'Transfer-Encoding': 'chunked'
    }
  }, function (error, result) {
    if (error) {
      throw error;
    }

    assert.strictEqual(result.statusCode, 200);

    // unstuck streams
    result.resume();
    server.close();
  });
});

process.on('exit', function () {
  assert.strictEqual(fieldsReceived, 1);
});
