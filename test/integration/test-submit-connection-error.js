'use strict';

/*
 * a connection that fails while the length of a file is still being measured
 * is passed to the callback of submit
 */
var common = require('../common');
var assert = common.assert;
var fs = require('fs');
var net = require('net');
var FormData = require(common.dir.lib + '/form_data');

var errors = [];

// a port that was just closed refuses connections
var server = net.createServer();
server.listen(0, '127.0.0.1', function () {
  var port = server.address().port;

  server.close(function () {
    var form = new FormData();

    form.append('my_file', fs.createReadStream(common.dir.fixture + '/unicycle.jpg'));

    form.submit('http://127.0.0.1:' + port + '/', function (err) {
      errors.push(err && err.code);
    });
  });
});

process.on('exit', function () {
  assert.deepEqual(errors, ['ECONNREFUSED']);
});
