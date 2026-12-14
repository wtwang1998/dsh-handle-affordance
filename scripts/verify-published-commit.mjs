// Fails a publish run when npm already holds this version from ANOTHER commit.
// The workflow skips `npm publish` for an existing version; without this check
// that skip is silent and the release step would attach notes to whatever
// commit the tag happens to point at.
//
// Provenance is read from npm's attestation endpoint for the published tarball.
// An attestation we cannot decode only warns: a legitimate re-run of the same
// tag must not be blocked by schema drift, while a decoded mismatch is fatal.

import { pathToFileURL } from 'node:url';

const PACKAGE = '@wtwang1998/dsh-handle-affordance';
const REGISTRY = 'https://registry.npmjs.org';

/** Pull the git commit out of an npm attestation response, or undefined. */
export function commitFromAttestation(json) {
  const envelopes = [];
  if (Array.isArray(json?.attestations)) {
    for (const entry of json.attestations) envelopes.push(entry?.bundle?.dsseEnvelope);
  }
  if (json?.dsseEnvelope !== undefined) envelopes.push(json.dsseEnvelope);
  for (const envelope of envelopes) {
    if (typeof envelope?.payload !== 'string') continue;
    let statement;
    try {
      statement = JSON.parse(Buffer.from(envelope.payload, 'base64').toString('utf8'));
    } catch {
      continue;
    }
    const dependencies = statement?.predicate?.buildDefinition?.resolvedDependencies;
    if (Array.isArray(dependencies)) {
      for (const dependency of dependencies) {
        const commit = dependency?.digest?.gitCommit;
        if (typeof commit === 'string' && commit.length >= 7) return commit;
      }
    }
    // Older SLSA v0.2 provenance keeps the commit under materials[].digest.sha1.
    const legacy = statement?.predicate?.materials?.[0]?.digest?.sha1;
    if (typeof legacy === 'string' && legacy.length >= 7) return legacy;
  }
  return undefined;
}

/** Decide whether an existing version may receive this run's release. */
export function decideSourceCheck({ published, current, version }) {
  if (published === undefined || published === '') {
    return {
      ok: true,
      warning: true,
      message: `could not read the provenance commit of ${version}; source check skipped`,
    };
  }
  if (published === current) {
    return { ok: true, warning: false, message: `${version} was published from this commit (${published})` };
  }
  return {
    ok: false,
    warning: false,
    message:
      `npm already has ${version} published from commit ${published}, but this run is ${current}. ` +
      'Refusing to attach release notes to a different commit; bump the version or move the tag.',
  };
}

/** Ask the registry for the attestation of one published version. */
async function publishedCommit(version) {
  const packument = await fetch(`${REGISTRY}/${encodeURIComponent(PACKAGE)}`, {
    headers: { accept: 'application/json' },
  });
  if (!packument.ok) return { commit: undefined, reason: `registry answered ${packument.status}` };
  const manifest = (await packument.json())?.versions?.[version];
  const url = manifest?.dist?.attestations?.url;
  if (typeof url !== 'string') return { commit: undefined, reason: 'this version carries no attestation' };
  const bundle = await fetch(url, { headers: { accept: 'application/json' } });
  if (!bundle.ok) return { commit: undefined, reason: `attestation endpoint answered ${bundle.status}` };
  return { commit: commitFromAttestation(await bundle.json()), reason: 'attestation decoded' };
}

async function main() {
  const version = process.env.VERSION;
  const current = process.env.GITHUB_SHA;
  if (version === undefined || current === undefined) {
    console.error('verify-published-commit: VERSION and GITHUB_SHA are required');
    process.exit(2);
  }
  const { commit, reason } = await publishedCommit(version);
  const verdict = decideSourceCheck({ published: commit, current, version });
  if (verdict.warning) {
    console.log(`::warning::${verdict.message} (${reason})`);
    return;
  }
  if (!verdict.ok) {
    console.log(`::error::${verdict.message}`);
    process.exit(1);
  }
  console.log(verdict.message);
}

if (process.argv[1] !== undefined && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await main();
}
