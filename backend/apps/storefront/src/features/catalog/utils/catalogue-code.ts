/** The code printed in the catalogue: the part of a SKU before the colour (A1064-ΜΑΥΡΟ → A1064). */
export function catalogueCode(sku: string): string {
  return sku.split("-")[0];
}
