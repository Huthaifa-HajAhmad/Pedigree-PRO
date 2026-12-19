const DIGITS_PER_PERSON = 12;
/** "ppro-colleague-code-v1" in base64url. Fixed, so both people get the same digits. */
const SALT = "cHByby1jb2xsZWFndWUtY29kZS12MQ";
const ITERATIONS = 256_000;

async function keyDigits(publicKey: string): Promise<string> {
  const { base64urlToBytes, deriveKeyFromPassphrase } = await import("@workspace/crypto");
  const { derivedKey } = await deriveKeyFromPassphrase(publicKey, SALT, ITERATIONS, 8);
  const value = new DataView(new Uint8Array(base64urlToBytes(derivedKey)).buffer).getBigUint64(0);
  return (value % 10n ** BigInt(DIGITS_PER_PERSON)).toString().padStart(DIGITS_PER_PERSON, "0");
}

/**
 * The 24 digits two colleagues compare by phone. They match only when each side holds
 * the other's real key, so a match shows that nobody swapped a key on the way.
 *
 * Each person adds 12 digits of their own. One code made from both keys together would
 * be weaker: an attacker could try many key pairs until two codes happen to match.
 * Here they must copy the digits of one given key, and the slow calculation (PBKDF2)
 * makes every try expensive.
 */
export async function colleagueCheckCode(ownKey: string, theirKey: string): Promise<string> {
  const halves = await Promise.all([ownKey, theirKey].sort().map(keyDigits));
  return halves.join("").match(/\d{4}/g)!.join(" ");
}
