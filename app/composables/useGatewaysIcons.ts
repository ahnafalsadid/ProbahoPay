export function useGatewayIcons() {
  const modules = import.meta.glob<string>('~/assets/gwIcon/*.{png,jpg,jpeg,webp,svg}', {
    eager: true,
    import: 'default',
  })

  const iconEntries = Object.entries(modules).map(([path, url]) => {
    const filename = path.split('/').pop() || path
    return { filename, url }
  })

  function resolveGatewayIcon(iconKey?: string | null, iconUrl?: string | null): string | null {
    if (iconUrl && iconUrl.trim()) return iconUrl.trim()
    if (!iconKey) return null

    const target = iconKey.trim().toLowerCase()
    const match = iconEntries.find(
      item =>
        item.filename.toLowerCase() === target
        || item.filename.replace(/\.[^.]+$/, '').toLowerCase() === target.replace(/\.[^.]+$/, ''),
    )
    return match?.url || null
  }

  return {
    availableIcons: iconEntries,
    resolveGatewayIcon,
  }
}
