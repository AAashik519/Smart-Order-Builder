
export const MOCK_SERVER_CLOCK_OFFSET = 90_000;

export const getMockServerTime = (
  clientTime: number = Date.now()
): string => {
  return new Date(
    clientTime + MOCK_SERVER_CLOCK_OFFSET
  ).toISOString();
};
