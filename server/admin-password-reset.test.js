import assert from "node:assert/strict";
import test from "node:test";
import { resetAdminPasswordOnce } from "./admin-password-reset.js";
import {
  createTemporaryAdminResetHandler,
  isStrongAdminResetSecret,
} from "./temporary-admin-reset.js";

const configured = {
  databaseName: "shuttle_app",
  email: "  ADMIN@EXAMPLE.EDU ",
  password: "unit-test-password-only",
};

function createUserModel(accounts, initialResetMarker = null) {
  const calls = { find: [], update: [], markerFind: [], markerInsert: [] };
  let marker = initialResetMarker;
  const connection = {
    async startSession() {
      return {
        async withTransaction(callback) {
          return callback();
        },
        async endSession() {},
      };
    },
  };
  const resetStateCollection = {
    async findOne(filter) {
      calls.markerFind.push(filter);
      return marker;
    },
    async insertOne(document) {
      calls.markerInsert.push(document);
      if (marker) throw Object.assign(new Error(), { code: 11000 });
      marker = document;
    },
  };
  const User = {
    find(filter) {
      calls.find.push(filter);
      return {
        select(selection) {
          assert.equal(selection, "_id role active +passwordHash");
          return {
            session() {
              return { lean: async () => accounts };
            },
          };
        },
      };
    },
    async updateOne(filter, update, options) {
      calls.update.push({ filter, update, options });
      return { matchedCount: 1, modifiedCount: 1 };
    },
  };
  return { User, calls, connection, resetStateCollection };
}

const bcryptImpl = {
  async compare(password, storedHash) {
    assert.equal(password, configured.password);
    return storedHash === "target-hash";
  },
  async hash(password, rounds) {
    assert.equal(password, configured.password);
    assert.equal(rounds, 12);
    return "test-only-hash";
  },
};

test("resets only the single active admin matching normalized email", async () => {
  const account = {
    _id: "admin-id",
    role: "admin",
    active: true,
    passwordHash: "old-hash",
  };
  const context = createUserModel([account]);
  const { User, calls } = context;

  await resetAdminPasswordOnce({
    ...configured,
    ...context,
    User,
    bcryptImpl,
  });

  assert.deepEqual(calls.find, [{ email: "admin@example.edu" }]);
  assert.deepEqual(
    calls.update.map(({ filter, update, options }) => ({
      filter,
      update,
      timestamps: options.timestamps,
    })),
    [
      {
        filter: {
          _id: "admin-id",
          email: "admin@example.edu",
          role: "admin",
          active: true,
          passwordHash: "old-hash",
        },
        update: { $set: { passwordHash: "test-only-hash" } },
        timestamps: false,
      },
    ],
  );
  assert.ok(calls.update[0].options.session);
  assert.equal(calls.markerFind.length, 1);
  assert.equal(calls.markerInsert.length, 1);
});

test("aborts without updating if the exact email has zero or multiple accounts", async () => {
  for (const accounts of [[], [{ _id: "one" }, { _id: "two" }]]) {
    const context = createUserModel(accounts);
    const { User, calls } = context;
    await assert.rejects(
      resetAdminPasswordOnce({
        ...configured,
        ...context,
        User,
        bcryptImpl,
      }),
      { code: "ADMIN_ACCOUNT_COUNT" },
    );
    assert.equal(calls.update.length, 0);
  }
});

test("aborts without updating if the matching account is inactive or not an admin", async () => {
  for (const account of [
    { _id: "inactive", role: "admin", active: false },
    { _id: "student", role: "student", active: true },
  ]) {
    const context = createUserModel([account]);
    const { User, calls } = context;
    await assert.rejects(
      resetAdminPasswordOnce({
        ...configured,
        ...context,
        User,
        bcryptImpl,
      }),
      { code: "ADMIN_ACCOUNT_NOT_ACTIVE_ADMIN" },
    );
    assert.equal(calls.update.length, 0);
  }
});

test("aborts before querying if the database name is not the expected production database", async () => {
  const context = createUserModel([
    { _id: "admin-id", role: "admin", active: true },
  ]);
  const { User, calls } = context;
  await assert.rejects(
    resetAdminPasswordOnce({
      ...configured,
      databaseName: "other",
      ...context,
      User,
      bcryptImpl,
    }),
    { code: "DATABASE_MISMATCH" },
  );
  assert.equal(calls.find.length, 0);
  assert.equal(calls.update.length, 0);
});

function createRequest(secret, secure = true) {
  return {
    secure,
    get(name) {
      if (name === "authorization") return `Bearer ${secret}`;
      return undefined;
    },
  };
}

function createResponse() {
  return {
    headers: {},
    statusCode: 200,
    body: undefined,
    set(name, value) {
      this.headers[name] = value;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    end() {
      this.ended = true;
      return this;
    },
  };
}

const resetSecret = "a".repeat(43);

function createHandler(context, options = {}) {
  return createTemporaryAdminResetHandler({
    ...context,
    User: context.User,
    bcryptImpl,
    getDatabaseName: () => "shuttle_app",
    email: configured.email,
    password: configured.password,
    resetSecret,
    ...options,
  });
}

test("requires a 43-character base64url reset secret", () => {
  assert.equal(isStrongAdminResetSecret(resetSecret, configured.password), true);
  assert.equal(isStrongAdminResetSecret("short", configured.password), false);
  assert.equal(
    isStrongAdminResetSecret("x".repeat(42), configured.password),
    false,
  );
  assert.equal(
    isStrongAdminResetSecret(`${"x".repeat(42)}!`, configured.password),
    false,
  );
  assert.equal(
    isStrongAdminResetSecret(configured.password, configured.password),
    false,
  );
});

test("rejects unauthorized and non-HTTPS requests before querying users", async () => {
  const context = createUserModel([
    {
      _id: "admin-id",
      role: "admin",
      active: true,
      passwordHash: "old-hash",
    },
  ]);
  const { calls } = context;
  const handler = createHandler(context);

  for (const request of [
    createRequest("wrong-secret"),
    {
      ...createRequest(resetSecret, false),
      headers: { "x-forwarded-proto": "https" },
    },
  ]) {
    const response = createResponse();
    await handler(request, response);
    assert.equal(response.statusCode, 404);
  }
  assert.equal(calls.find.length, 0);
  assert.equal(calls.update.length, 0);
});

test("consumes the reset mechanism after one successful update", async () => {
  const context = createUserModel([
    {
      _id: "admin-id",
      role: "admin",
      active: true,
      passwordHash: "old-hash",
    },
  ]);
  const { calls } = context;
  let consumedCalls = 0;
  const handler = createHandler(context, {
    onConsumed: () => {
      consumedCalls += 1;
    },
  });

  const response = createResponse();
  await handler(createRequest(resetSecret), response);
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, { status: "reset" });
  assert.equal(consumedCalls, 1);
  assert.equal(calls.update.length, 1);

  const secondResponse = createResponse();
  await handler(createRequest(resetSecret), secondResponse);
  assert.equal(secondResponse.statusCode, 404);
  assert.equal(calls.update.length, 1);
});

test("recognizes the durable reset marker after handler recreation", async () => {
  const context = createUserModel(
    [
      {
        _id: "admin-id",
        role: "admin",
        active: true,
        passwordHash: "target-hash",
      },
    ],
    { _id: "temporary-admin-password-reset-v1" },
  );
  const { calls } = context;
  let consumedCalls = 0;
  const handler = createHandler(context, {
    onConsumed: () => {
      consumedCalls += 1;
    },
  });

  const response = createResponse();
  await handler(createRequest(resetSecret), response);
  assert.equal(response.statusCode, 404);
  assert.equal(consumedCalls, 1);
  assert.equal(calls.update.length, 0);
  assert.equal(calls.markerInsert.length, 0);
});

test("returns a generic failure and leaves the mechanism available if validation fails", async () => {
  const context = createUserModel([
    {
      _id: "student-id",
      role: "student",
      active: true,
      passwordHash: "old-hash",
    },
  ]);
  const { calls } = context;
  const handler = createHandler(context);

  const response = createResponse();
  await handler(createRequest(resetSecret), response);
  assert.equal(response.statusCode, 409);
  assert.deepEqual(response.body, { error: "Reset could not be completed." });
  assert.equal(calls.update.length, 0);

  const retryResponse = createResponse();
  await handler(createRequest(resetSecret), retryResponse);
  assert.equal(retryResponse.statusCode, 409);
  assert.equal(calls.update.length, 0);
});

test("handles a failed conditional update without consuming the reset secret", async () => {
  const context = createUserModel([
    {
      _id: "admin-id",
      role: "admin",
      active: true,
      passwordHash: "old-hash",
    },
  ]);
  const { User, calls } = context;
  User.updateOne = async (filter, update) => {
    calls.update.push({ filter, update });
    return { matchedCount: 0, modifiedCount: 0 };
  };
  let consumedCalls = 0;
  const handler = createHandler(context, {
    onConsumed: () => {
      consumedCalls += 1;
    },
  });

  const response = createResponse();
  await handler(createRequest(resetSecret), response);
  assert.equal(response.statusCode, 409);
  assert.deepEqual(response.body, { error: "Reset could not be completed." });
  assert.equal(consumedCalls, 0);
  assert.equal(calls.update.length, 1);
});

test("does not consume the reset secret if the durable marker cannot be written", async () => {
  const context = createUserModel([
    {
      _id: "admin-id",
      role: "admin",
      active: true,
      passwordHash: "old-hash",
    },
  ]);
  context.resetStateCollection.insertOne = async () => {
    throw new Error("storage failure");
  };
  let consumedCalls = 0;
  const handler = createHandler(context, {
    onConsumed: () => {
      consumedCalls += 1;
    },
  });

  const response = createResponse();
  await handler(createRequest(resetSecret), response);
  assert.equal(response.statusCode, 409);
  assert.deepEqual(response.body, { error: "Reset could not be completed." });
  assert.equal(consumedCalls, 0);
});
