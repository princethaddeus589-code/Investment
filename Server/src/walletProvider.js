/*
 * SECURITY GATE — intentionally not connected to a live provider.
 *
 * Implement this adapter only after choosing and onboarding with a custody provider.
 * Follow that provider's current official documentation. Never accept client-supplied
 * deposit confirmations or private keys. Verify webhook signatures, enforce idempotency,
 * reconcile provider transactions and use provider-side withdrawal controls.
 */
export class WalletProviderNotConfigured extends Error {
  constructor(){ super("Bitcoin wallet services are not enabled. SaveTrail must finish provider onboarding and security review first."); this.status=503; }
}
export async function createDepositAddress(){ throw new WalletProviderNotConfigured(); }
export async function broadcastWithdrawal(){ throw new WalletProviderNotConfigured(); }
