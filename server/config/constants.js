// Shared business constants for SlotSync.
// Single source of truth for booking rules used by models, services and tests.

export const SLOT_MINUTES = 15;
export const SLOT_MS = SLOT_MINUTES * 60 * 1000; // 900000 ms

export const MAX_BOOKING_HOURS = 4;
export const MAX_BOOKING_MS = MAX_BOOKING_HOURS * 60 * 60 * 1000;

export const HOLD_MINUTES = 5;
export const HOLD_MS = HOLD_MINUTES * 60 * 1000;

export const BOOKING_STATUSES = ['pending', 'confirmed', 'cancelled'];

export const RESOURCE_TYPES = ['meeting_room', 'lab', 'workspace', 'equipment', 'other'];

// Statuses that occupy a resource's time slots and must never overlap.
export const SLOT_HOLDING_STATUSES = ['pending', 'confirmed'];
