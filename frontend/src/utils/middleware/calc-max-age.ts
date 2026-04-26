/**
 * @param exp - jwt `exp` claim (seconds since epoch)
 * @returns seconds remaining until expiry; -1 when no exp is provided
 */
export const calcMaxAge = ({ exp }: { exp?: number }) => {
  if (!exp) return -1
  const currentTime = Math.floor(Date.now() / 1000)
  return exp - currentTime
}
