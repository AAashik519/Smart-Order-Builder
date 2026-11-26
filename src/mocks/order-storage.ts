
import { seedOrders } from "../data/orders.seed";

import type { Order } from "../types/order.types";

interface PersistedOrderRecord {
  idempotencyKey: string;
  order: Order;
}

const STORAGE_KEY = "smart-canteen:orders:v2";

const createSeedRecords = (): PersistedOrderRecord[] =>
  seedOrders.map((order) => ({
    idempotencyKey: `seed:${order.id}`,
    order: structuredClone(order),
  }));

let memoryRecords = createSeedRecords();

const cloneRecords = (
  records: PersistedOrderRecord[]
): PersistedOrderRecord[] => structuredClone(records);

const getStorage = (): Storage | null => {
  try {
    if (typeof localStorage === "undefined") {
      return null;
    }

    return localStorage;
  } catch {
    return null;
  }
};

const isRecord = (
  value: unknown
): value is Record<string, unknown> => {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
};

const isPersistedOrderRecord = (
  value: unknown
): value is PersistedOrderRecord => {
  if (!isRecord(value) || !isRecord(value.order)) {
    return false;
  }

  return (
    typeof value.idempotencyKey === "string" &&
    typeof value.order.id === "string" &&
    Array.isArray(value.order.items) &&
    typeof value.order.total === "number" &&
    typeof value.order.createdAt === "string" &&
    typeof value.order.paymentMethod === "string" &&
    isRecord(value.order.breakdown)
  );
};

const writeRecords = (
  records: PersistedOrderRecord[]
): void => {
  memoryRecords = cloneRecords(records);

  const storage = getStorage();

  if (!storage) {
    return;
  }

  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify(records)
    );
  } catch {
    // In-memory records remain available when storage fails.
  }
};

const readRecords = (): PersistedOrderRecord[] => {
  const storage = getStorage();

  if (!storage) {
    return cloneRecords(memoryRecords);
  }

  try {
    const storedValue = storage.getItem(STORAGE_KEY);

    if (storedValue === null) {
      const seededRecords = createSeedRecords();

      writeRecords(seededRecords);

      return cloneRecords(seededRecords);
    }

    const parsed: unknown = JSON.parse(storedValue);

    if (!Array.isArray(parsed)) {
      return cloneRecords(memoryRecords);
    }

    const validRecords = parsed.filter(
      isPersistedOrderRecord
    );

    memoryRecords = cloneRecords(validRecords);

    return cloneRecords(validRecords);
  } catch {
    return cloneRecords(memoryRecords);
  }
};

// Get all historical and newly created orders.
export const getOrders = (): Order[] => {
  return readRecords()
    .map((record) => record.order)
    .sort(
      (first, second) =>
        new Date(second.createdAt).getTime() -
        new Date(first.createdAt).getTime()
    );
};

// Get order using its checkout idempotency key.
export const getPersistedOrderByIdempotencyKey = (
  idempotencyKey: string
): Order | null => {
  const record = readRecords().find(
    (item) => item.idempotencyKey === idempotencyKey
  );

  return record
    ? structuredClone(record.order)
    : null;
};

// Save a new order without creating duplicates.
export const savePersistedOrder = (
  idempotencyKey: string,
  order: Order
): Order => {
  const records = readRecords();

  const existingRecord = records.find(
    (record) =>
      record.idempotencyKey === idempotencyKey ||
      record.order.id === order.id
  );

  if (existingRecord) {
    return structuredClone(existingRecord.order);
  }

  const updatedRecords = [
    ...records,
    {
      idempotencyKey,
      order: structuredClone(order),
    },
  ];

  writeRecords(updatedRecords);

  return structuredClone(order);
};

// Reset storage to demo historical orders.
// Mainly useful for isolated tests.
export const resetOrderStorage = (): void => {
  writeRecords(createSeedRecords());
};
