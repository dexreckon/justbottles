export function productLabel(p: { size: string; style: string | null; type: string }) {
  return p.style ? `${p.size} ${p.style} ${p.type}` : `${p.size} ${p.type}`;
}

export function variantLabel(p: { style: string | null; type: string }) {
  return p.style ? `${p.style} ${p.type}` : p.type;
}

export function sizeTypeLabel(size: string, type: string) {
  return `${size} ${type}`;
}
