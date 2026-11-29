// PRUEBA DE ACCESIBILIDAD (NFR-USAB / P-10): reglas WCAG 2.1 A y AA con axe-core.
const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

for (const ruta of ["/login", "/registro"]) {
  test(`Accesibilidad WCAG en ${ruta}`, async ({ page }) => {
    await page.goto(ruta);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    for (const v of r.violations) {
      console.log(`[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} elementos) en ${ruta}`);
    }
    const criticas = r.violations.filter((v) => v.impact === "critical");
    expect(criticas, "No debe haber violaciones críticas de accesibilidad").toEqual([]);
  });
}
