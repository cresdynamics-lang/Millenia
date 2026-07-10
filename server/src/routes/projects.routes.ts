import { Router } from 'express'
import { query, withTransaction } from '../db/pool.js'
import { authenticate, requireRoles } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/errorHandler.js'
import { writeAuditLog } from '../services/audit.service.js'

const router = Router()
router.use(authenticate)

router.get('/projects', asyncHandler(async (req, res) => {
  const { status, business_unit, manager } = req.query
  let sql = `SELECT p.*, u.name AS manager_name, c.name AS client_name,
             (SELECT COUNT(*)::int FROM tasks t WHERE t.project_id = p.id AND t.status = 'done' AND t.deleted_at IS NULL) AS tasks_done,
             (SELECT COUNT(*)::int FROM tasks t WHERE t.project_id = p.id AND t.deleted_at IS NULL) AS tasks_total
             FROM projects p
             LEFT JOIN users u ON u.id = p.project_manager_id
             LEFT JOIN customers c ON c.id = p.client_id
             WHERE p.deleted_at IS NULL`
  const params: string[] = []
  if (status) { sql += ` AND p.status = $${params.length + 1}`; params.push(String(status)) }
  if (business_unit) { sql += ` AND p.business_unit_id = $${params.length + 1}`; params.push(String(business_unit)) }
  if (manager) { sql += ` AND p.project_manager_id = $${params.length + 1}`; params.push(String(manager)) }
  sql += ` ORDER BY p.created_at DESC`
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.post('/projects', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { name, description, businessUnitId, departmentId, status, startDate, targetEndDate, budgetAmount, currency, projectManagerId, clientId } = req.body
  const { rows } = await query(
    `INSERT INTO projects (name, description, business_unit_id, department_id, status, start_date, target_end_date, budget_amount, currency, project_manager_id, client_id, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    [name, description, businessUnitId, departmentId, status ?? 'planning', startDate, targetEndDate, budgetAmount, currency ?? 'KES', projectManagerId, clientId, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.get('/projects/:id', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT p.*, u.name AS manager_name FROM projects p
     LEFT JOIN users u ON u.id = p.project_manager_id WHERE p.id = $1 AND p.deleted_at IS NULL`,
    [req.params.id],
  )
  if (!rows[0]) { res.status(404).json({ error: 'Not found' }); return }
  const { rows: milestones } = await query(`SELECT * FROM project_milestones WHERE project_id = $1 AND deleted_at IS NULL`, [req.params.id])
  const { rows: issues } = await query(`SELECT * FROM project_issues WHERE project_id = $1 AND deleted_at IS NULL`, [req.params.id])
  res.json({ ...rows[0], milestones, issues })
}))

router.patch('/projects/:id', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { name, description, status, targetEndDate, budgetAmount } = req.body
  const { rows } = await query(
    `UPDATE projects SET name = COALESCE($1,name), description = COALESCE($2,description), status = COALESCE($3,status),
     target_end_date = COALESCE($4,target_end_date), budget_amount = COALESCE($5,budget_amount), updated_at = NOW()
     WHERE id = $6 RETURNING *`,
    [name, description, status, targetEndDate, budgetAmount, req.params.id],
  )
  res.json(rows[0])
}))

router.get('/projects/:id/tasks', asyncHandler(async (req, res) => {
  const { rows } = await query(`SELECT t.*, u.name AS assignee_name FROM tasks t LEFT JOIN users u ON u.id = t.assigned_to WHERE t.project_id = $1 AND t.deleted_at IS NULL`, [req.params.id])
  res.json({ data: rows })
}))

router.post('/tasks', asyncHandler(async (req, res) => {
  const { projectId, title, description, assignedTo, priority, dueDate, departmentId } = req.body
  const { rows } = await query(
    `INSERT INTO tasks (project_id, title, description, assigned_to, priority, due_date, department_id, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [projectId, title, description, assignedTo, priority ?? 'medium', dueDate, departmentId, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.patch('/tasks/:id', asyncHandler(async (req, res) => {
  const { status, assignedTo, priority, dueDate, blockedReason } = req.body
  if (status === 'blocked' && !blockedReason) {
    res.status(400).json({ error: 'blocked_reason required when status is blocked' })
    return
  }
  const { rows } = await query(
    `UPDATE tasks SET status = COALESCE($1,status), assigned_to = COALESCE($2,assigned_to), priority = COALESCE($3,priority),
     due_date = COALESCE($4,due_date), blocked_reason = COALESCE($5,blocked_reason), updated_at = NOW()
     WHERE id = $6 RETURNING *`,
    [status, assignedTo, priority, dueDate, blockedReason, req.params.id],
  )
  res.json(rows[0])
}))

router.post('/tasks/:id/handoff', asyncHandler(async (req, res) => {
  const { toDepartmentId, handoffNote } = req.body
  const { rows: taskRows } = await query(`SELECT * FROM tasks WHERE id = $1`, [req.params.id])
  if (!taskRows[0]) { res.status(404).json({ error: 'Task not found' }); return }
  const fromDept = taskRows[0].department_id ?? req.user!.departmentId
  const { rows } = await query(
    `INSERT INTO task_handoffs (task_id, from_department_id, to_department_id, handoff_note, handed_off_by, created_by)
     VALUES ($1,$2,$3,$4,$5,$5) RETURNING *`,
    [req.params.id, fromDept, toDepartmentId, handoffNote, req.user!.id],
  )
  res.status(201).json(rows[0])
}))

router.get('/tasks/handoffs/pending', asyncHandler(async (req, res) => {
  const deptId = req.user!.departmentId
  if (!deptId) { res.json({ data: [] }); return }
  const { rows } = await query(
    `SELECT h.*, t.title AS task_title, d.name AS from_department_name
     FROM task_handoffs h
     JOIN tasks t ON t.id = h.task_id
     JOIN departments d ON d.id = h.from_department_id
     WHERE h.to_department_id = $1 AND h.status = 'pending_acceptance' AND h.deleted_at IS NULL`,
    [deptId],
  )
  res.json({ data: rows })
}))

router.patch('/tasks/:id/handoff/accept', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `UPDATE task_handoffs SET status = 'accepted', accepted_by = $1, accepted_at = NOW(), updated_at = NOW()
     WHERE task_id = $2 AND status = 'pending_acceptance' RETURNING *`,
    [req.user!.id, req.params.id],
  )
  if (rows[0]) {
    await query(`UPDATE tasks SET department_id = $1, updated_at = NOW() WHERE id = $2`, [rows[0].to_department_id, req.params.id])
  }
  res.json(rows[0] ?? { error: 'No pending handoff' })
}))

router.post('/timesheets', asyncHandler(async (req, res) => {
  const { projectId, taskId, date, hoursLogged, description } = req.body
  const { rows } = await query(
    `INSERT INTO timesheets (user_id, project_id, task_id, date, hours_logged, description, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$1) RETURNING *`,
    [req.user!.id, projectId, taskId, date, hoursLogged, description],
  )
  res.status(201).json(rows[0])
}))

router.get('/timesheets', asyncHandler(async (req, res) => {
  const { user, project, status } = req.query
  let sql = `SELECT ts.*, p.name AS project_name FROM timesheets ts JOIN projects p ON p.id = ts.project_id WHERE ts.deleted_at IS NULL`
  const params: string[] = []
  if (user) { sql += ` AND ts.user_id = $${params.length + 1}`; params.push(String(user)) }
  else if (req.user!.role === 'staff') { sql += ` AND ts.user_id = $${params.length + 1}`; params.push(req.user!.id) }
  if (project) { sql += ` AND ts.project_id = $${params.length + 1}`; params.push(String(project)) }
  if (status) { sql += ` AND ts.status = $${params.length + 1}`; params.push(String(status)) }
  const { rows } = await query(sql, params)
  res.json({ data: rows })
}))

router.patch('/timesheets/:id/submit', asyncHandler(async (req, res) => {
  const { rows } = await query(
    `UPDATE timesheets SET status = 'submitted', updated_at = NOW()
     WHERE id = $1 AND user_id = $2 AND status = 'draft' RETURNING *`,
    [req.params.id, req.user!.id],
  )
  if (!rows[0]) { res.status(400).json({ error: 'Timesheet not found or not draft' }); return }
  res.json(rows[0])
}))

router.patch('/timesheets/:id/approve', requireRoles('admin', 'director', 'hod'), asyncHandler(async (req, res) => {
  const { rows } = await query(
    `UPDATE timesheets SET status = 'approved', approved_by = $1, approved_at = NOW(), updated_at = NOW()
     WHERE id = $2 AND status = 'submitted' RETURNING *`,
    [req.user!.id, req.params.id],
  )
  if (!rows[0]) { res.status(400).json({ error: 'Timesheet not found or not submitted' }); return }
  res.json(rows[0])
}))

router.post('/projects/:id/issues', asyncHandler(async (req, res) => {
  const { title, description, severity, assignedTo } = req.body
  const { rows } = await query(
    `INSERT INTO project_issues (project_id, title, description, severity, raised_by, assigned_to, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$5) RETURNING *`,
    [req.params.id, title, description, severity ?? 'medium', req.user!.id, assignedTo],
  )
  res.status(201).json(rows[0])
}))

router.patch('/issues/:id', asyncHandler(async (req, res) => {
  const { status, assignedTo } = req.body
  const { rows } = await query(
    `UPDATE project_issues SET status = COALESCE($1,status), assigned_to = COALESCE($2,assigned_to), updated_at = NOW() WHERE id = $3 RETURNING *`,
    [status, assignedTo, req.params.id],
  )
  res.json(rows[0])
}))

router.get('/projects/:id/reports/progress', asyncHandler(async (req, res) => {
  const { rows: tasks } = await query(
    `SELECT COUNT(*) FILTER (WHERE status = 'done')::int AS done, COUNT(*)::int AS total FROM tasks WHERE project_id = $1 AND deleted_at IS NULL`,
    [req.params.id],
  )
  const { rows: milestones } = await query(
    `SELECT COUNT(*) FILTER (WHERE status = 'completed')::int AS done, COUNT(*)::int AS total FROM project_milestones WHERE project_id = $1 AND deleted_at IS NULL`,
    [req.params.id],
  )
  const { rows: project } = await query(`SELECT target_end_date, start_date FROM projects WHERE id = $1`, [req.params.id])
  res.json({
    taskCompletionPercent: tasks[0].total ? Math.round((tasks[0].done / tasks[0].total) * 100) : 0,
    milestoneCompletionPercent: milestones[0].total ? Math.round((milestones[0].done / milestones[0].total) * 100) : 0,
    targetEndDate: project[0]?.target_end_date,
    startDate: project[0]?.start_date,
  })
}))

router.get('/projects/:id/reports/profitability', asyncHandler(async (_req, res) => {
  res.status(501).json({
    error: 'Profitability report blocked until hourly_cost_rate policy is confirmed with Nelson',
    openQuestion: true,
  })
}))

export default router
