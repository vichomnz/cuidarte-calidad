// PRUEBAS UNITARIAS DE CAJA NEGRA - Cuidarte+
// Diseñadas desde los requisitos del ERS (login y política de contraseñas NFR-SEG-2).
const { loginSchema, registerSchema } = require("../../src/validations/auth");

const esValido = (schema, datos) => schema.isValid(datos);

describe("Login: largo del nombre de usuario (3 a 50)", () => {
  test.each([
    ["vacío", "", false],
    ["2 caracteres (límite - 1)", "ab", false],
    ["3 caracteres (límite)", "abc", true],
    ["50 caracteres (límite)", "a".repeat(50), true],
    ["51 caracteres (límite + 1)", "a".repeat(51), false],
  ])("Usuario %s -> válido: %s", async (_c, usuario, esperado) => {
    await expect(esValido(loginSchema, { nombre_usuario: usuario, password: "x" })).resolves.toBe(esperado);
  });

  test("Sin contraseña -> inválido", async () => {
    await expect(esValido(loginSchema, { nombre_usuario: "admin" })).resolves.toBe(false);
  });
});

describe("Registro: política de contraseñas del ERS (>=12 con complejidad)", () => {
  const base = { nombre_usuario: "usuario_qa", correo: "qa@correo.cl" };
  test.each([
    ["corta (6)", "Abc123!x", false],
    ["11 sin llegar a 12", "Abcdef123!x", false],
    ["sin mayúscula", "abcdef123!@xy", false],
    ["sin dígito", "Abcdefghij!@", false],
    ["sin símbolo", "Abcdef123456", false],
    ["válida (12+ con todo)", "ClaveSegura12!", true],
  ])("Contraseña %s -> válida: %s", async (_c, password, esperado) => {
    await expect(esValido(registerSchema, { ...base, password })).resolves.toBe(esperado);
  });

  test("Correo con formato inválido -> inválido", async () => {
    await expect(esValido(registerSchema, { ...base, correo: "no-es-correo", password: "ClaveSegura12!" })).resolves.toBe(false);
  });
});
