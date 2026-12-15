import crypto from 'node:crypto';

/**
 * Stable content version for the Chinese term dictionary. Metadata such as
 * generatedAt is intentionally excluded so rebuilding without content changes
 * does not invalidate clients' cached dictionary.
 */
export function computeDataVersion(terms) {
  const { meta, ...sections } = terms || {};
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(sections))
    .digest('hex')
    .slice(0, 16);
}

export const computeTermsVersion = computeDataVersion;
