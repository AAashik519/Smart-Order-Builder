
export const calculateServerTimeOffset = (
  serverTime: string,
  clientTime: number = Date.now()
): number => {
  const serverTimestamp = new Date(serverTime).getTime();

  if (Number.isNaN(serverTimestamp)) {
    throw new Error("Invalid server time.");
  }

  return serverTimestamp - clientTime;
};

export const getServerNow = (
  offset: number,
  clientTime: number = Date.now()
): number => {
  return clientTime + offset;
};

export const getServerNowISO = (
  offset: number,
  clientTime: number = Date.now()
): string => {
  return new Date(getServerNow(offset, clientTime)).toISOString();
};
