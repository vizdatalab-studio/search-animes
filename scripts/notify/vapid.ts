import { createECDH, createHash } from "node:crypto";

// Chaves VAPID derivadas do ADMIN_TOKEN: menos um segredo para guardar à mão.
// O mesmo ADMIN_TOKEN dá sempre as mesmas chaves, por isso as subscrições continuam válidas entre execuções.
const N = BigInt("0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551");

export function vapidFromSecret(secret: string): { publicKey: string; privateKey: string } {
  let seed = createHash("sha256").update(`nextsaga-vapid:${secret}`).digest();
  // garantir 0 < d < n (probabilidade de repetir é desprezável)
  while (BigInt(`0x${seed.toString("hex")}`) % N === 0n || BigInt(`0x${seed.toString("hex")}`) >= N) seed = createHash("sha256").update(seed).digest();
  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(seed);
  return { publicKey: ecdh.getPublicKey().toString("base64url"), privateKey: seed.toString("base64url") };
}

// Uso no workflow: imprime só a chave PÚBLICA (vai para a app).
if (process.argv[1]?.endsWith("vapid.ts") && process.argv[2] === "public") {
  const s = process.env.ADMIN_TOKEN;
  if (!s) throw new Error("ADMIN_TOKEN em falta");
  process.stdout.write(vapidFromSecret(s).publicKey);
}
