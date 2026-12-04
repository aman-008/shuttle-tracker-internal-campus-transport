const resetError = (code) => Object.assign(new Error(code), { code });
const resetMarkerId = "temporary-admin-password-reset-v1";

function isValidEmail(email) {
  return (
    typeof email === "string" &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  );
}

export async function resetAdminPasswordOnce({
  User,
  bcryptImpl,
  connection,
  resetStateCollection,
  databaseName,
  email,
  password,
}) {
  if (databaseName !== "shuttle_app") throw resetError("DATABASE_MISMATCH");

  const normalizedEmail =
    typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!isValidEmail(normalizedEmail)) throw resetError("INVALID_ADMIN_EMAIL");
  if (
    typeof password !== "string" ||
    password.length < 12 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    throw resetError("INVALID_ADMIN_PASSWORD");
  }

  if (!connection || !resetStateCollection) {
    throw resetError("RESET_STORAGE_UNAVAILABLE");
  }

  const session = await connection.startSession();
  let passwordChanged = false;
  try {
    const stateCollection =
      typeof resetStateCollection === "function"
        ? await resetStateCollection()
        : resetStateCollection;
    await session.withTransaction(async () => {
      const marker = await stateCollection.findOne(
        { _id: resetMarkerId },
        { session },
      );
      if (marker) throw resetError("ADMIN_RESET_ALREADY_APPLIED");

      const accounts = await User.find({ email: normalizedEmail })
        .select("_id role active +passwordHash")
        .session(session)
        .lean();
      if (accounts.length !== 1) throw resetError("ADMIN_ACCOUNT_COUNT");

      const account = accounts[0];
      if (account.role !== "admin" || account.active !== true) {
        throw resetError("ADMIN_ACCOUNT_NOT_ACTIVE_ADMIN");
      }
      if (typeof account.passwordHash !== "string") {
        throw resetError("ADMIN_ACCOUNT_INVALID");
      }

      if (await bcryptImpl.compare(password, account.passwordHash)) {
        await stateCollection.insertOne(
          { _id: resetMarkerId, consumedAt: new Date() },
          { session },
        );
        return;
      }

      const passwordHash = await bcryptImpl.hash(password, 12);
      const result = await User.updateOne(
        {
          _id: account._id,
          email: normalizedEmail,
          role: "admin",
          active: true,
          passwordHash: account.passwordHash,
        },
        { $set: { passwordHash } },
        { timestamps: false, session },
      );
      if (result.matchedCount !== 1 || result.modifiedCount !== 1) {
        throw resetError("ADMIN_UPDATE_NOT_CONFIRMED");
      }

      await stateCollection.insertOne(
        { _id: resetMarkerId, consumedAt: new Date() },
        { session },
      );
      passwordChanged = true;
    });
  } finally {
    await session.endSession();
  }

  return passwordChanged;
}
