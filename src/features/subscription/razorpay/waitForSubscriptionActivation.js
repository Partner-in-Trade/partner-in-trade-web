const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Wait until the backend reports the requested plan as ACTIVE.
 * Razorpay webhooks are asynchronous; allow up to 60 seconds for the backend
 * to verify the payment and activate the subscription before leaving onboarding.
 * A checkout callback alone is never sufficient to grant paid access.
 */
export async function waitForSubscriptionActivation({
  planCode,
  fetchSubscriptionMe,
  maxAttempts = 40,
  intervalMs = 1500,
  wait = delay,
}) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const subscription = await fetchSubscriptionMe();
      if (subscription?.status === 'ACTIVE' && subscription?.effectivePlanCode === planCode) {
        return true;
      }
    } catch {
      // Retry while backend verification/webhook processing is pending.
    }
    if (attempt < maxAttempts - 1) await wait(intervalMs);
  }
  return false;
}
