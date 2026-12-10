import { it, expect } from "vitest";
import { vapidFromSecret } from "./vapid";

it("derives a stable, valid VAPID key pair from the admin secret", () => {
  const a = vapidFromSecret("um segredo comprido qualquer");
  const b = vapidFromSecret("um segredo comprido qualquer");
  expect(a).toEqual(b);
  expect(Buffer.from(a.publicKey, "base64url")).toHaveLength(65);
  expect(Buffer.from(a.privateKey, "base64url")).toHaveLength(32);
  expect(vapidFromSecret("outro").publicKey).not.toBe(a.publicKey);
});
