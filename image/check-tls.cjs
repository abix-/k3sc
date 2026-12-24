// Public test endpoints documented at https://emudhra.we-have-a-problem.com/.
const assert = require('node:assert/strict');
const https = require('node:https');
const { spawnSync } = require('node:child_process');

function connect(url) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, (response) => {
      response.resume();
      resolve();
    });
    request.setTimeout(15000, () => request.destroy(new Error('TLS check timed out')));
    request.on('error', reject);
  });
}

function curl(url) {
  const result = spawnSync('curl', ['--silent', '--show-error', '--max-time', '15',
    '--output', '/dev/null', url], { encoding: 'utf8', timeout: 20000 });
  if (result.error) throw result.error;
  return result;
}

async function main() {
  const [major, minor, patch] = process.versions.node.split('.').map(Number);
  assert(major === 22 && (minor > 23 || (minor === 23 && patch >= 4)),
    `Node 22.23.4 or newer in the 22.x branch is required, got ${process.versions.node}`);

  const control = 'https://example.com/';
  await connect(control);
  const valid = curl(control);
  assert.equal(valid.status, 0, `curl valid HTTPS control: ${valid.stderr}`);

  for (const host of ['dv-g3b-emudhra.we-have-a-problem.com',
    'dv-g3b-aaa-emudhra.we-have-a-problem.com']) {
    const url = `https://${host}/`;
    await assert.rejects(connect(url), (error) =>
      /CERT|ISSUER|SELF_SIGNED/.test(error.code || ''),
    `${host}: Node must reject the certificate, not fail for another reason`);
    const rejected = curl(url);
    assert.equal(rejected.status, 60, `${host}: curl must reject the certificate: ${rejected.stderr}`);
    console.log(`[tls] Node and curl reject ${host}`);
  }
}

main().catch((error) => {
  console.error(`[tls] ${error.stack}`);
  process.exitCode = 1;
});
