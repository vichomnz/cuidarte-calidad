// PRUEBAS DE SISTEMA Y COMPATIBILIDAD (caja negra) - Cuidarte+
// Se ejecutan en 3 perfiles (computador, celular, tablet) => compatibilidad (P-12).
const { test, expect } = require("@playwright/test");

async function iniciarSesion(page, usuario, clave) {
  await page.goto("/login");
  await page.getByTestId("input-nombre-usuario").fill(usuario);
  await page.getByTestId("input-password").fill(clave);
  await page.getByTestId("button-login").click();
}

test("La página de inicio de sesión carga correctamente", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByTestId("button-login")).toBeVisible();
});

test("Credenciales incorrectas no dan acceso", async ({ page }) => {
  await iniciarSesion(page, "admin", "clave-equivocada");
  await expect(page).toHaveURL(/\/login/);
});

test("Una ruta protegida sin sesión redirige al login", async ({ page }) => {
  await page.goto("/pacientes");
  await expect(page).toHaveURL(/\/login/);
});

test("Login válido de administrador entra al sistema", async ({ page }) => {
  await iniciarSesion(page, "admin", "admin");
  await expect(page).toHaveURL(/\/home/, { timeout: 15000 });
});
