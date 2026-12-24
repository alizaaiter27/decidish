const MIN_LENGTH = 32;
// Sample values from the docs and env.example are public, so they are never valid.
const PLACEHOLDER = /^(<|your|change|replace)/i;

function readJwtSecret(env = process.env) {
  const secret = (env.JWT_SECRET || '').trim();
  if (secret.length < MIN_LENGTH || PLACEHOLDER.test(secret)) {
    throw new Error(
      `JWT_SECRET is missing, shorter than ${MIN_LENGTH} characters, or a sample value. ` +
        'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))" ' +
        'and set it in backend/.env.'
    );
  }
  return secret;
}

module.exports = { readJwtSecret };
