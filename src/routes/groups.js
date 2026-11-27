import { Router } from 'express';
import {
  createGroup,
  listGroups,
  deleteGroup,
  addMember,
  getGroupSummary,
  addExpense,
  deleteExpense,
} from '../services/groups.js';
import { handleMessage } from '../services/assistant.js';

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const groupsRouter = Router();

groupsRouter.get('/', asyncHandler(async (_req, res) => {
  res.json(listGroups());
}));

groupsRouter.post('/', asyncHandler(async (req, res) => {
  const group = await createGroup(req.body || {});
  res.status(201).json(getGroupSummary(group.id));
}));

groupsRouter.get('/:id', asyncHandler(async (req, res) => {
  res.json(getGroupSummary(req.params.id));
}));

groupsRouter.delete('/:id', asyncHandler(async (req, res) => {
  await deleteGroup(req.params.id);
  res.status(204).end();
}));

groupsRouter.post('/:id/members', asyncHandler(async (req, res) => {
  const member = await addMember(req.params.id, req.body?.name);
  res.status(201).json(member);
}));

groupsRouter.post('/:id/expenses', asyncHandler(async (req, res) => {
  const expense = await addExpense(req.params.id, req.body || {});
  res.status(201).json({ expense, summary: getGroupSummary(req.params.id) });
}));

groupsRouter.delete('/:id/expenses/:expenseId', asyncHandler(async (req, res) => {
  await deleteExpense(req.params.id, req.params.expenseId);
  res.json(getGroupSummary(req.params.id));
}));

groupsRouter.post('/:id/assistant', asyncHandler(async (req, res) => {
  const result = await handleMessage(req.params.id, req.body?.message);
  res.json(result);
}));
