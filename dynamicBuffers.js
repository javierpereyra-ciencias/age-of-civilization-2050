// Cada cuadro reconstruye el prefijo activo. No se usa el resto del lote.
// Three expresa el rango en componentes, no en puntos ni bytes.
export function uploadActive(attribute,count){
 if(!count)return
 attribute.clearUpdateRanges()
 attribute.addUpdateRange(0,Math.min(count,attribute.count)*attribute.itemSize)
 attribute.needsUpdate=true
}
