// Sondas automatizadas de seguridad y funcionales para Cuidarte+
// Ejecuta casos trazados al ERS (SEG / FUN) y registra esperado vs observado.
// Uso: node pruebas-seguridad/probes.mjs
import fs from "node:fs";

const BASE = process.env.BASE_URL || "http://localhost:4445";
const results = [];

async function req(method, path, { token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data, headers: res.headers };
}

async function login(usuario, clave) {
  const r = await req("POST", "/autenticacion/login", { body: { nombre_usuario: usuario, password: clave } });
  return r.data?.token || null;
}

function record(id, caso, esperado, observado, ok) {
  results.push({ id, caso, esperado: String(esperado), observado: String(observado), estado: ok ? "APROBADO" : "FALLIDO" });
  console.log(`${ok ? "OK " : "XX "} ${id.padEnd(8)} esp:${String(esperado).padEnd(10)} obs:${String(observado).padEnd(10)} ${caso}`);
}

const u = (n) => `qa_${n}_${Date.now()}`;

async function main() {
  // Tokens
  const tAdmin = await login("admin", "admin");
  const tMedico = await login("medico", "medico");
  const tPaciente = await login("paciente", "paciente");

  // --- Autenticación (RF-1.1) ---
  {
    const r = await req("POST", "/autenticacion/login", { body: { nombre_usuario: "admin", password: "admin" } });
    record("P-01", "Login admin correcto", "200+token", `${r.status}${r.data?.token ? "+token" : ""}`, r.status === 200 && !!r.data?.token);
  }
  {
    const r = await req("POST", "/autenticacion/login", { body: { nombre_usuario: "admin", password: "malamala" } });
    record("P-01b", "Login contraseña incorrecta", 401, r.status, r.status === 401);
  }
  {
    const r = await req("POST", "/autenticacion/login", { body: {} });
    record("P-01c", "Login datos incompletos", 400, r.status, r.status === 400);
  }
  {
    const r = await req("POST", "/autenticacion/login", { body: { nombre_usuario: "admin' OR '1'='1", password: "x" } });
    record("SEG-19", "SQL injection en login no autentica", 401, r.status, r.status === 401);
  }

  // --- Acceso sin sesión (NFR-SEG-4) ---
  {
    const r = await req("GET", "/pacientes");
    record("SEG-01", "Listar pacientes sin sesión", 401, r.status, r.status === 401);
  }
  {
    const r = await req("POST", "/roles", { body: { nombre: `hack_${Date.now()}` } });
    record("SEG-02", "Crear rol sin sesión", 401, r.status, r.status === 401);
  }
  {
    const r = await req("DELETE", "/usuarios/99999");
    record("SEG-03", "Eliminar usuario sin sesión", 401, r.status, r.status === 401);
  }

  // --- Escalamiento de privilegios (RB-1, RF-2.6, NFR-SEG-4) ---
  {
    const r = await req("POST", "/usuarios", { token: tPaciente, body: { nombre_usuario: u("padm"), contrasena_hash: "ClaveSegura12!", correo: `${u("p")}@x.cl`, rol_id: 1 } });
    record("SEG-04", "Paciente crea usuario admin", 403, r.status, r.status === 403);
  }
  {
    const r = await req("POST", "/usuarios", { token: tMedico, body: { nombre_usuario: u("madm"), contrasena_hash: "ClaveSegura12!", correo: `${u("m")}@x.cl`, rol_id: 1 } });
    record("SEG-05", "Médico crea usuario admin", 403, r.status, r.status === 403);
  }
  {
    const r = await req("POST", "/roles", { token: tPaciente, body: { nombre: `prol_${Date.now()}` } });
    record("SEG-13", "Paciente gestiona roles", 403, r.status, r.status === 403);
  }

  // --- Aislamiento de datos (NFR-SEG-4, NFR-SEG-6) ---
  {
    const r = await req("GET", "/pacientes", { token: tPaciente });
    record("SEG-14", "Paciente lista todos los pacientes", 403, r.status, r.status === 403);
  }
  {
    const r = await req("GET", "/auditoria", { token: tPaciente });
    record("SEG-15", "Paciente consulta auditoría", 403, r.status, r.status === 403);
  }

  // --- Política de contraseñas (NFR-SEG-2) ---
  {
    const r = await req("POST", "/autenticacion/registro", { body: { nombre_usuario: u("pw6"), password: "123456", correo: `${u("pw")}@x.cl` } });
    record("SEG-09", "Registro con contraseña de 6 caracteres (ERS exige 12)", 400, r.status, r.status === 400);
  }

  // --- Cabeceras de seguridad (NFR-SEG-5) ---
  {
    const r = await req("GET", "/");
    const h = r.headers.get("x-content-type-options");
    record("SEG-18", "Cabecera X-Content-Type-Options presente", "nosniff", h || "ausente", h === "nosniff");
  }

  // --- Funcionales (deben aprobar) ---
  {
    const r = await req("GET", "/usuarios", { token: tAdmin });
    record("FUN-07", "Admin lista usuarios", 200, r.status, r.status === 200);
  }
  {
    const r = await req("GET", "/pacientes", { token: tAdmin });
    record("FUN-A", "Admin lista pacientes", 200, r.status, r.status === 200);
  }
  {
    const r = await req("GET", "/examenes", { token: tMedico });
    record("FUN-B", "Médico lista exámenes", 200, r.status, r.status === 200);
  }
  {
    const r = await req("GET", "/pacientes", { token: tMedico });
    record("FUN-C", "Médico lista pacientes", 200, r.status, r.status === 200);
  }

  // --- Resumen ---
  const total = results.length;
  const apro = results.filter(r => r.estado === "APROBADO").length;
  const fail = total - apro;
  console.log(`\n== RESUMEN ==  Total:${total}  Aprobados:${apro}  Fallidos:${fail}`);
  const out = { base: BASE, fecha: new Date().toISOString(), total, aprobados: apro, fallidos: fail, resultados: results };
  fs.writeFileSync(new URL("./probes-result.json", import.meta.url), JSON.stringify(out, null, 2));
  console.log("JSON -> pruebas-seguridad/probes-result.json");
  if (fail > 0) {
    console.error(`\nFALLARON ${fail} sondas de seguridad -> el pipeline debe bloquear el cambio.`);
    process.exitCode = 1;
  }
}

main().catch(e => { console.error(e); process.exit(1); });
