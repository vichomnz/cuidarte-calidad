// PRUEBA DE RENDIMIENTO DE CUIDARTE+ (NFR-PERF / P-09)
// Perfil "humo": pocas personas. Perfil "carga": hasta 200 a la vez (NFR-PERF-3).
import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://localhost:4445";
const PERFIL = __ENV.PERFIL || "humo";

const perfiles = {
  humo: [
    { duration: "10s", target: 5 },
    { duration: "20s", target: 5 },
    { duration: "5s", target: 0 },
  ],
  carga: [
    { duration: "30s", target: 50 },
    { duration: "1m", target: 200 },
    { duration: "1m", target: 200 },
    { duration: "30s", target: 0 },
  ],
};

export const options = {
  stages: perfiles[PERFIL],
  thresholds: {
    http_req_duration: ["p(95)<300"], // NFR-PERF-1: CRUD simple < 300 ms
    http_req_failed: ["rate<0.01"],    // < 1 % de errores
  },
};

export function setup() {
  const res = http.post(
    `${BASE_URL}/autenticacion/login`,
    JSON.stringify({ nombre_usuario: "admin", password: "admin" }),
    { headers: { "Content-Type": "application/json" } }
  );
  check(res, { "login correcto": (r) => r.status === 200 });
  return { token: res.json("token") };
}

export default function (datos) {
  const params = { headers: { Authorization: `Bearer ${datos.token}` } };
  const pacientes = http.get(`${BASE_URL}/pacientes`, params);
  check(pacientes, { "listar pacientes 200": (r) => r.status === 200 });
  const examenes = http.get(`${BASE_URL}/examenes`, params);
  check(examenes, { "listar examenes 200": (r) => r.status === 200 });
  sleep(1);
}
