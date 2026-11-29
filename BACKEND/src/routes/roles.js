const express = require('express');
const { pool } = require('../db');
const jwt = require('jsonwebtoken');
const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'inseguro';

function getUserFromAuthHeader(req) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return null;
  try {
    const token = auth.substring(7);
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

// Mitigación (NFR-SEG-4 / RB-1): solo un administrador autenticado gestiona roles
function requireAdmin(req, res) {
  const authUser = getUserFromAuthHeader(req);
  if (!authUser) {
    res.status(401).json({ error: 'No autorizado', glosa: 'Token inválido o ausente' });
    return null;
  }
  if (authUser.rolNombre !== 'admin' && authUser.rolNombre !== 'administrador') {
    res.status(403).json({ error: 'Acción no permitida', glosa: 'Solo un administrador puede gestionar roles' });
    return null;
  }
  return authUser;
}

router.post('/', async (req, res) => {
  const authUser = requireAdmin(req, res);
  if (!authUser) return;
  const { nombre } = req.body;
  try {
    const result = await pool.query('INSERT INTO roles (nombre) VALUES ($1) RETURNING *', [nombre]);

    await pool.query('INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)', [
      authUser?.nombreUsuario || null,
      `ROLES_CREAR: creó rol ${nombre}`,
    ]);

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al crear rol', glosa: err.message || err.toString() });
  }
});

router.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM roles ORDER BY id DESC');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al listar roles', glosa: err.message || err.toString() });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM roles WHERE id=$1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'No encontrado' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al obtener rol', glosa: err.message || err.toString() });
  }
});

router.put('/:id', async (req, res) => {
  const authUser = requireAdmin(req, res);
  if (!authUser) return;
  const { nombre } = req.body;
  try {
    const result = await pool.query('UPDATE roles SET nombre=$1 WHERE id=$2 RETURNING *', [nombre, req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'No encontrado' });

    await pool.query('INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)', [
      authUser?.nombreUsuario || null,
      `ROLES_ACTUALIZAR: actualizó rol ID ${req.params.id}`,
    ]);

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al actualizar rol', glosa: err.message || err.toString() });
  }
});

router.delete('/:id', async (req, res) => {
  const authUser = requireAdmin(req, res);
  if (!authUser) return;
  try {
    const result = await pool.query('DELETE FROM roles WHERE id=$1 RETURNING *', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'No encontrado' });

    await pool.query('INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)', [
      authUser?.nombreUsuario || null,
      `ROLES_ELIMINAR: eliminó rol ID ${req.params.id}`,
    ]);

    res.json({ deleted: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al eliminar rol', glosa: err.message || err.toString() });
  }
});

module.exports = router;


