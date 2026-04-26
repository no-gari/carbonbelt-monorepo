export const matchingPath = (paths: string[], pathname: string) =>
  paths.some((path) => {
    if (path === '/') return pathname === '/'
    return pathname === path || pathname.startsWith(`${path}/`)
  })
