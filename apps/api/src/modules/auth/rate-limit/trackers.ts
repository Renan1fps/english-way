import { normalizeIp } from '@nestjs/throttler';
import type { ThrottlerGetTrackerFunction } from '@nestjs/throttler';
import type { Request } from 'express';
import type { AuthenticatedRequest } from '../../../common/auth';
import { peerAddress, visitorAddress } from '../client-address';

type TrackedRequest = Request & AuthenticatedRequest;

// Guards run before validation, so the body may hold anything.
function emailOf({ user, body }: TrackedRequest): string {
  const email: unknown = user?.email ?? body?.email;
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

// Groups IPv6 addresses by /64, so one host cannot rotate through its own block.
function addressKey(address: string | null): string {
  return address ? normalizeIp(address) : 'unknown';
}

function tracker(key: (request: TrackedRequest) => string): ThrottlerGetTrackerFunction {
  return (request) => key(request as TrackedRequest);
}

const visitor = (request: TrackedRequest) => addressKey(visitorAddress(request));
const peer = (request: TrackedRequest) => addressKey(peerAddress(request));

export const byVisitor = tracker(visitor);
export const byPeer = tracker(peer);
export const byVisitorAndEmail = tracker((request) => `${visitor(request)}|${emailOf(request)}`);
export const byPeerAndEmail = tracker((request) => `${peer(request)}|${emailOf(request)}`);
export const byEmail = tracker(emailOf);
