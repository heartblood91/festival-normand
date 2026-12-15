/**
 * Two decimals is about 1 km: enough to sort the programme by distance, too coarse to
 * pinpoint a home in a shared link, the history or a cache key.
 */
export const approximateCoordinate = (value: number) => Math.round(value * 100) / 100 + 0

/** For the URL: "49.28", never "-0.00". */
export const formatApproximateCoordinate = (value: number) =>
  approximateCoordinate(value).toFixed(2)
