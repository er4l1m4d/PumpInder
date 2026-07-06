import { describe, it, expect } from 'vitest';
import {
  SERVICE_FEE_WALLET,
  TOKEN_MINTS,
  TOKEN_DECIMALS,
  TOKEN_SYMBOLS,
  FEE_AMOUNTS,
} from '@/constants/tokens';

describe('tokens constants', () => {
  it('SERVICE_FEE_WALLET is a valid base58 address', () => {
    expect(SERVICE_FEE_WALLET).toMatch(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
  });

  it('USDC mint is a valid base58 address', () => {
    expect(TOKEN_MINTS.USDC).toMatch(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
  });

  it('USDT mint is a valid base58 address', () => {
    expect(TOKEN_MINTS.USDT).toMatch(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
  });

  it('USDC and USDT have 6 decimals', () => {
    expect(TOKEN_DECIMALS.USDC).toBe(6);
    expect(TOKEN_DECIMALS.USDT).toBe(6);
  });

  it('PINDER has 9 decimals', () => {
    expect(TOKEN_DECIMALS.PINDER).toBe(9);
  });

  it('fee amounts are positive numbers', () => {
    expect(FEE_AMOUNTS.LIKE).toBeGreaterThan(0);
    expect(FEE_AMOUNTS.SUPERLIKE).toBeGreaterThan(0);
    expect(FEE_AMOUNTS.TIP.SMALL).toBeGreaterThan(0);
    expect(FEE_AMOUNTS.TIP.MEDIUM).toBeGreaterThan(0);
    expect(FEE_AMOUNTS.TIP.LARGE).toBeGreaterThan(0);
  });

  it('fee tiers are ordered correctly', () => {
    expect(FEE_AMOUNTS.LIKE).toBeLessThan(FEE_AMOUNTS.TIP.SMALL);
    expect(FEE_AMOUNTS.TIP.SMALL).toBeLessThan(FEE_AMOUNTS.TIP.MEDIUM);
    expect(FEE_AMOUNTS.TIP.MEDIUM).toBeLessThan(FEE_AMOUNTS.TIP.LARGE);
  });

  it('token symbols match keys', () => {
    expect(TOKEN_SYMBOLS.USDC).toBe('USDC');
    expect(TOKEN_SYMBOLS.USDT).toBe('USDT');
    expect(TOKEN_SYMBOLS.PINDER).toBe('PINDER');
  });
});
