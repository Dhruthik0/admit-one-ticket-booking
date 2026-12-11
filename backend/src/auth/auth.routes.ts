import { Router } from 'express';
import { login, loginSchema, register, registerSchema } from './auth.service.js';

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  res.status(201).json(await register(registerSchema.parse(req.body)));
});

authRouter.post('/login', async (req, res) => {
  res.json(await login(loginSchema.parse(req.body)));
});
