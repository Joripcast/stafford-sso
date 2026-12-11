// Shim for Windows exFAT drives where libuv returns EISDIR instead of EINVAL on fs.readlink for regular files.
const fs = require('node:fs');

function toEinval(err) {
  if (err && err.code === 'EISDIR') {
    err.code = 'EINVAL';
    err.errno = -4071;
  }
  return err;
}

const origReadlink = fs.readlink.bind(fs);
fs.readlink = function readlinkPatched(path, options, callback) {
  if (typeof options === 'function') {
    callback = options;
    options = undefined;
  }
  return origReadlink(path, options, (err, linkString) => {
    callback(toEinval(err), linkString);
  });
};

const origReadlinkSync = fs.readlinkSync.bind(fs);
fs.readlinkSync = function readlinkSyncPatched(path, options) {
  try {
    return origReadlinkSync(path, options);
  } catch (err) {
    throw toEinval(err);
  }
};

const origPromisesReadlink = fs.promises.readlink.bind(fs.promises);
fs.promises.readlink = async function promisesReadlinkPatched(path, options) {
  try {
    return await origPromisesReadlink(path, options);
  } catch (err) {
    throw toEinval(err);
  }
};
