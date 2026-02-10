const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 5001;

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const authenticateToken = require('./middleware/auth');

app.use(cors());
app.use(express.json());

// Auth Routes
app.post('/register', async (req, res) => {
    const { name, email, password, role } = req.body;
    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const user = await prisma.user.create({
            data: {
                name,
                email,
                password: hashedPassword,
                role: role || 'USER' // Allow role for testing, default to USER
            },
        });
        res.json(user);
    } catch (error) {
        res.status(500).json({ error: 'User already exists' });
    }
});

app.post('/login', async (req, res) => {
    const { email, password } = req.body;
    try {
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return res.status(400).json({ error: 'User not found' });

        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) return res.status(400).json({ error: 'Invalid password' });

        const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, 'your_jwt_secret');
        res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
    } catch (error) {
        res.status(500).json({ error: 'Login failed' });
    }
});

app.get('/me', authenticateToken, async (req, res) => {
    try {
        const user = await prisma.user.findUnique({ where: { id: req.user.id } });
        res.json(user);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch user' });
    }
});

// Stats Endpoint (Universal)
app.get('/stats', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const isAdmin = req.user.role === 'ADMIN';

        // Define filter based on role
        const where = {};
        if (!isAdmin) {
            where.OR = [
                { assignedToId: userId },
                { assignedById: userId }
            ];
        }

        const totalTasks = await prisma.task.count({ where });

        const tasksByStatus = await prisma.task.groupBy({
            by: ['status'],
            where,
            _count: { status: true },
        });

        const tasksByUser = await prisma.task.groupBy({
            by: ['assignedToId'],
            where,
            _count: { assignedToId: true },
        });

        // Get user names for the tasksByUser data
        const userIds = tasksByUser.map(item => item.assignedToId).filter(id => id !== null);
        const users = await prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, name: true }
        });

        const tasksByUserWithNames = tasksByUser.map(item => {
            const user = users.find(u => u.id === item.assignedToId);
            return {
                name: user ? user.name : 'Unassigned',
                count: item._count.assignedToId
            };
        });

        const overdueTasks = await prisma.task.count({
            where: {
                ...where,
                dueDate: { lt: new Date() },
                status: { not: 'COMPLETED' }
            }
        });

        res.json({
            totalTasks,
            tasksByStatus: tasksByStatus.map(item => ({ name: item.status, value: item._count.status })),
            tasksByUser: tasksByUserWithNames,
            overdueTasks
        });
    } catch (error) {
        console.error('Failed to fetch stats', error);
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});

// Get all users
app.get('/users', async (req, res) => {
    try {
        const users = await prisma.user.findMany();
        res.json(users);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch users' });
    }
});

// Get tasks with filters
app.get('/tasks', authenticateToken, async (req, res) => {
    const { status, assignedTo } = req.query;
    const where = {};

    console.log('GET /tasks query:', req.query);
    console.log('GET /tasks user:', req.user);

    // Filter by status if provided
    if (status) where.status = status;

    // Role-based filtering
    if (req.user.role === 'ADMIN') {
        // Admin can see all tasks, or filter by specific user
        if (assignedTo) where.assignedToId = parseInt(assignedTo);
    } else {
        // Regular user can ONLY see tasks assigned to them or created by them
        where.OR = [
            { assignedToId: req.user.id },
            { assignedById: req.user.id }
        ];
        // If they try to filter by someone else, it naturally won't match OR logic unless they created it for that person
        // But to be strict, we might ignore assignedTo or use it to filter within their scope
        if (assignedTo) {
            // If filtering, we add it to the criteria (must be one of their accessible tasks AND assigned to X)
            if (where.OR) {
                where.AND = { assignedToId: parseInt(assignedTo) };
            } else {
                where.assignedToId = parseInt(assignedTo);
            }
        }
    }

    console.log('GET /tasks where:', JSON.stringify(where, null, 2));

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    try {
        const [tasks, total] = await prisma.$transaction([
            prisma.task.findMany({
                where,
                include: {
                    assignedBy: true,
                    assignedTo: true,
                },
                orderBy: {
                    dueDate: 'asc',
                },
                skip,
                take: limit,
            }),
            prisma.task.count({ where }),
        ]);

        res.json({
            tasks,
            total,
            page,
            totalPages: Math.ceil(total / limit),
        });
    } catch (error) {
        console.error('Failed to fetch tasks', error);
        res.status(500).json({ error: 'Failed to fetch tasks' });
    }
});

// Create a task
app.post('/tasks', authenticateToken, async (req, res) => {
    const { title, description, status, dueDate, assignedToId } = req.body;

    console.log('POST /tasks body:', req.body);
    console.log('POST /tasks user:', req.user);

    if (!dueDate) {
        return res.status(400).json({ error: 'Due date is required' });
    }

    try {
        const task = await prisma.task.create({
            data: {
                title,
                description,
                status: status || 'PENDING',
                dueDate: new Date(dueDate),
                assignedById: req.user.id, // Set from authenticated user
                assignedToId: assignedToId ? parseInt(assignedToId) : null,
            },
        });
        res.json(task);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create task' });
    }
});

// Update a task (full update)
app.patch('/tasks/:id', authenticateToken, async (req, res) => {
    const { id } = req.params;
    const { title, description, status, dueDate, assignedToId } = req.body;

    try {
        const existingTask = await prisma.task.findUnique({
            where: { id: parseInt(id) },
        });

        if (!existingTask) {
            return res.status(404).json({ error: 'Task not found' });
        }

        const userId = req.user.id;
        const isCreator = userId === existingTask.assignedById;
        const isAssignee = userId === existingTask.assignedToId;

        const updateData = {};

        if (isCreator) {
            // Creator can update everything
            if (title !== undefined) updateData.title = title;
            if (description !== undefined) updateData.description = description;
            if (status !== undefined) updateData.status = status;
            if (dueDate !== undefined) updateData.dueDate = dueDate ? new Date(dueDate) : null;
            if (assignedToId !== undefined) updateData.assignedToId = assignedToId ? parseInt(assignedToId) : null;
        } else if (isAssignee) {
            // Assignee can ONLY update status
            if (title || description || dueDate || assignedToId) {
                return res.status(403).json({ error: 'Assignees can only update status' });
            }
            if (status !== undefined) updateData.status = status;
        } else {
            return res.status(403).json({ error: 'Not authorized to edit this task' });
        }

        const task = await prisma.task.update({
            where: { id: parseInt(id) },
            data: updateData,
        });
        res.json(task);
    } catch (error) {
        console.error('Failed to update task', error);
        res.status(500).json({ error: 'Failed to update task' });
    }
});

// Delete a task
app.delete('/tasks/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.task.delete({
            where: { id: parseInt(id) },
        });
        res.json({ message: 'Task deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete task' });
    }
});

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
