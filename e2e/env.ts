// Settings shared by playwright.config.ts and the tests. These credentials only exist on the e2e test server.
// Each run's port, store and folders come from e2eRun() in ./run.ts.
export const E2E_ADMIN = { email: "e2e@example.com", password: "e2e-test-password-not-for-production-use" };
export const E2E_JWT_SECRET = "e2e-only-jwt-secret-0123456789-abcdefghijklmnop";
