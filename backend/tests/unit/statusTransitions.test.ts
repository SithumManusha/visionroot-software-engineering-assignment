import { describe, expect, it } from 'vitest';
import { RequestStatus, Role } from '@prisma/client';
import { ALLOWED_TRANSITIONS, canRoleTransition, isValidTransition } from '../../src/modules/requests/statusTransitions';

const { PENDING, IN_PROGRESS, RESOLVED, CANCELLED } = RequestStatus;

describe('isValidTransition', () => {
  it.each([
    [PENDING, IN_PROGRESS],
    [PENDING, CANCELLED],
    [IN_PROGRESS, RESOLVED],
    [IN_PROGRESS, CANCELLED],
  ])('allows %s -> %s', (from, to) => {
    expect(isValidTransition(from, to)).toBe(true);
  });

  it.each([
    [PENDING, RESOLVED], // must go through IN_PROGRESS first
    [PENDING, PENDING],
    [IN_PROGRESS, PENDING], // cannot go backwards
    [RESOLVED, PENDING],
    [RESOLVED, IN_PROGRESS],
    [RESOLVED, CANCELLED],
    [CANCELLED, PENDING],
    [CANCELLED, IN_PROGRESS],
    [CANCELLED, RESOLVED],
  ])('rejects %s -> %s', (from, to) => {
    expect(isValidTransition(from, to)).toBe(false);
  });

  it('treats RESOLVED and CANCELLED as final states', () => {
    expect(ALLOWED_TRANSITIONS[RESOLVED]).toHaveLength(0);
    expect(ALLOWED_TRANSITIONS[CANCELLED]).toHaveLength(0);
  });
});

describe('canRoleTransition', () => {
  it('lets an ADMIN perform every valid transition', () => {
    expect(canRoleTransition(Role.ADMIN, PENDING, IN_PROGRESS)).toBe(true);
    expect(canRoleTransition(Role.ADMIN, IN_PROGRESS, RESOLVED)).toBe(true);
    expect(canRoleTransition(Role.ADMIN, IN_PROGRESS, CANCELLED)).toBe(true);
  });

  it('never lets an ADMIN perform an invalid transition', () => {
    expect(canRoleTransition(Role.ADMIN, RESOLVED, PENDING)).toBe(false);
  });

  it('lets a USER only cancel a PENDING request', () => {
    expect(canRoleTransition(Role.USER, PENDING, CANCELLED)).toBe(true);
    expect(canRoleTransition(Role.USER, PENDING, IN_PROGRESS)).toBe(false);
    expect(canRoleTransition(Role.USER, IN_PROGRESS, CANCELLED)).toBe(false);
    expect(canRoleTransition(Role.USER, IN_PROGRESS, RESOLVED)).toBe(false);
  });
});
