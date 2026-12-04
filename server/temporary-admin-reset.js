import { createHash, timingSafeEqual } from "node:crypto";
import { resetAdminPasswordOnce } from "./admin-password-reset.js";

export function isStrongAdminResetSecret(secret, adminPassword) {
  return (
    typeof secret === "string" &&
    /^[A-Za-z0-9_-]{43}$/.test(secret) &&
    secret !== adminPassword
  );
}

function matchesResetSecret(authorization, expectedSecret) {
  if (typeof authorization !== "string") return false;
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(authorization);
  if (!match) return false;

  const providedDigest = createHash("sha256").update(match[1]).digest();
  const expectedDigest = createHash("sha256").update(expectedSecret).digest();
  return timingSafeEqual(providedDigest, expectedDigest);
}

export function createTemporaryAdminResetHandler({
  User,
  bcryptImpl,
  connection,
  resetStateCollection,
  getDatabaseName,
  email,
  password,
  resetSecret,
  onConsumed = () => {},
}) {
  let activeSecret = isStrongAdminResetSecret(resetSecret, password)
    ? resetSecret
    : null;
  let consumed = false;
  let inProgress = false;

  function consume() {
    consumed = true;
    activeSecret = null;
    onConsumed();
  }

  return async function temporaryAdminReset(request, response) {
    response.set("Cache-Control", "no-store");
    response.set("Pragma", "no-cache");

    if (consumed || !activeSecret) {
      return response.status(404).end();
    }
    if (
      request.secure !== true ||
      !matchesResetSecret(request.get?.("authorization"), activeSecret)
    ) {
      return response.status(404).end();
    }
    if (inProgress) {
      return response.status(409).json({ error: "Reset is already in progress." });
    }

    inProgress = true;
    try {
      const passwordChanged = await resetAdminPasswordOnce({
        User,
        bcryptImpl,
        connection,
        resetStateCollection,
        databaseName: getDatabaseName(),
        email,
        password,
      });
      consume();
      return response
        .status(200)
        .json({ status: passwordChanged ? "reset" : "already_applied" });
    } catch (error) {
      if (error?.code === "ADMIN_RESET_ALREADY_APPLIED") {
        consume();
        return response.status(404).end();
      }
      return response
        .status(409)
        .json({ error: "Reset could not be completed." });
    } finally {
      inProgress = false;
    }
  };
}
