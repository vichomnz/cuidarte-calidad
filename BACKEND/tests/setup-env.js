process.env.DATABASE_URL =
  process.env.DATABASE_URL ||
  "postgres://postgres:postgres@localhost:15443/cuidarteplus";
process.env.JWT_SECRET = process.env.JWT_SECRET || "clave-solo-para-pruebas";
